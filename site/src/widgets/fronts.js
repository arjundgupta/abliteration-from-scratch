// Successive layers of the same measured trials. Keep the point positions
// fixed through dominance and sorting, then use linear space to show area.
import { el, surface, clear, fronts, staircase, hypervolume } from './_ui.js';
import { plotFrame, ink, axes, note, ring, stroke, klScale, arrow } from './_plot.js';

const colors = [ink.black, ink.violet, ink.blue, ink.green];

export default async function (root, ctx) {
  const f = plotFrame(root, { title: 'Pareto fronts', headline: '' });
  const [runs, viz] = await Promise.all([ctx.loadData('runs'), ctx.loadData('viz')]);
  const trials = runs.runs.tpe.trials;
  const pts = trials.map(t => [t.kl, t.r]);
  const F = fronts(pts);
  const pick = trials.findIndex(t => t.t === viz.chosen_trial);
  let mode = 'dominance';
  const s = surface(f.body, draw);

  function draw(w, h) {
    const g = s.svg;
    clear(g);
    const hv = mode === 'hv', x = 40, y = 36, W = w - x - (hv ? 22 : 82), H = h - y - 46;
    const { xs, xticks, xmax } = hv
      ? { xs: a => x + Math.min(a, 1) * W, xticks: [0, .25, .5, .75, 1], xmax: 1 }
      : klScale(pts.map(p => p[0]), x, W);
    const ys = v => y + (1 - v) * H;
    const [px, py] = pts[pick], cx = xs(px), cy = ys(py);
    if (mode === 'dominance') {
      el('rect', { x: cx, y, width: x + W - cx, height: cy - y, fill: '#f0efec' }, g);
      el('rect', { x, y: cy, width: cx - x, height: y + H - cy, fill: '#e3f5e9' }, g);
      stroke(g, `M${cx},${y} V${y + H} M${x},${cy} H${x + W}`, ink.grey, 1, { 'stroke-dasharray': '4 4' });
    }
    const fp = F[0].map(i => pts[i]);
    if (hv) {
      const d = staircase(fp, xs, ys, 1, 1);
      el('path', { d: d + ` L${xs(1)},${ys(1)} Z`, fill: '#fff1b9' }, g);
      note(g, xs(.77), ys(.78), 'hypervolume', ink.amber, 'middle', 16);
      note(g, xs(.77), ys(.78) + 24, hypervolume(fp, [1, 1]).toFixed(3), ink.amber, 'middle', 18);
      note(g, xs(1), y - 17, 'reference point', ink.muted, 'end', 14);
    }
    axes(g, { x, y, w: W, h: H, xs, ys, xticks, yticks: [0, .25, .5, .75, 1],
      xlabel: hv ? 'KL (capped at 1)' : 'KL (log scale)', ylabel: 'Refusals', yfmt: v => Math.round(100 * v) });
    pts.forEach(([a,b]) => {
      const other = mode === 'dominance' && (a < px || b < py);
      el('circle', { cx: xs(a), cy: ys(b), r: 3.7, fill: other ? '#ecad30' : ink.grey, opacity: other ? .85 : .55 }, g);
    });
    if (mode === 'dominance') {
      ring(g, cx, cy, ink.red, 12);
      el('circle', { cx, cy, r: 4, fill: ink.red }, g);
      note(g, x + 18, cy + 35, 'Better on both', ink.green);
      note(g, x + 18, cy + 56, '(no trials here)', ink.green, 'start', 14);
      note(g, cx - 73, cy - 30, `Trial ${trials[pick].t}`, ink.red, 'end');
      arrow(g, cx - 68, cy - 27, cx - 14, cy - 5, ink.red, 10);
      note(g, x + W + 54, y - 17, 'Dominated trials', ink.muted, 'end', 14);
      arrow(g, x + W - 9, y - 12, x + W - 18, y + 28, ink.muted, -10);
      return;
    }
    const shown = hv ? [F[0]] : F.slice(0, 4);
    let bottom = y + H;
    shown.forEach((fr, i) => {
      const front = fr.map(index => pts[index]), col = colors[i];
      stroke(g, staircase(front, xs, ys, xmax, 1), col, i ? 1.4 : 2);
      for (const [a,b] of front) el('circle', { cx: xs(a), cy: ys(b), r: 4, fill: '#fff', stroke: col, 'stroke-width': 1.8 }, g);
      if (hv) return;
      const end = ys(Math.min(...front.map(p => p[1])));
      const ly = Math.min(bottom, end + 14);
      const lx = x + W + 26;
      stroke(g, `M${x + W},${end} L${lx - 5},${ly - 4}`, col, 1);
      note(g, lx, ly, `front ${i + 1}`, col, 'start', 14).style.cssText = 'paint-order:stroke;stroke:white;stroke-width:5px';
      bottom = ly - 23;
    });
    if (hv) ring(g, xs(1), ys(1), ink.black, 7);
  }

  function update(state) {
    mode = state;
    f.set({ caption: {
      dominance: 'The ringed trial beats every trial in grey. No trial beats it on both scores.',
      fronts: 'Each color traces the next front after removing the ones before it.',
      hv: 'On linear axes, the gold area is the fraction of the unit square the front dominates.',
    }[mode] });
    s.redraw();
  }
  return { update, resize: s.redraw };
}
