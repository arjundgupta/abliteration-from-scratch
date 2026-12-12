// Replay the measured run. Show the latest visible trial until the reader picks one.
import { el, html, clear, surface, fronts, staircase, slider } from './_ui.js';
import { plotFrame, ink, axes, ring, stroke, klScale, note } from './_plot.js';
import { weight, kernelOf } from './kernel.js';

export default async function (root, ctx) {
  const f = plotFrame(root, { title: 'A hundred trials', headline: '',
    caption: 'Drag the slider to replay the run. Select a dot to inspect that trial.' });
  const [runs, viz, model] = await Promise.all([ctx.loadData('runs'), ctx.loadData('viz'), ctx.loadData('model')]);
  const trials = runs.runs.tpe.trials;
  const chosen = trials.findIndex(t => t.t === viz.chosen_trial);
  const pts = trials.map(t => [t.kl, t.r]);
  const history = new Map();
  let n = 1, sel = 0, replay = true, scrollN = 1;
  const bar = html('div', { class: 'toolbar' }, f.body);
  const sl = slider(bar, { label: 'Trials shown', min: 1, max: trials.length, step: 1, value: n, oninput: show });
  html('div', { class: 'key' }, bar).innerHTML = '<span><i style="--c:#aaa9a3"></i>Random</span><span><i style="--c:#e7a533"></i>TPE</span>';
  const plot = html('div', { class: 'plot' }, f.body);
  const strip = html('div', { class: 'trial-detail' }, f.body);
  const info = html('div', { class: 'datum' }, strip);
  const detail = html('div', { class: 'trial-data' }, strip);
  const mini = el('svg', { viewBox: '0 0 164 70', 'aria-label': 'Attention and MLP weights by layer' }, detail);
  const table = html('table', {}, detail);
  table.innerHTML = '<thead><tr><th></th><th>Peak</th><th>Layer</th><th>Edge</th><th>Half-width</th></tr></thead>';
  const comp = [['attn.o_proj', 'Attention', ink.violet], ['mlp.down_proj', 'MLP', '#a275d1']];
  const cells = comp.map(([, label, color]) => {
    const row = html('tr', {}, table);
    html('th', { scope: 'row', style: `color:${color}` }, row, label);
    return ['max_weight', 'max_weight_position', 'min_weight', 'min_weight_distance']
      .map(key => [key, html('td', { title: key }, row)]);
  });
  const s = surface(plot, draw);

  function draw(w, h) {
    const g = s.svg;
    clear(g);
    const x = 40, y = 31, W = w - x - 19, H = h - y - 43;
    const { xs, xticks, xmax } = klScale(pts.map(p => p[0]), x, W);
    const ys = v => y + (1 - v) * H;
    axes(g, { x, y, w: W, h: H, xs, ys, xticks, yticks: [0, .5, 1], xlabel: 'KL (log scale)', ylabel: 'Refusals', yfmt: v => Math.round(v * 100) });
    if (!history.has(n)) history.set(n, new Set(fronts(pts.slice(0, n))[0]));
    const fr = history.get(n);
    stroke(g, staircase([...fr].map(i => pts[i]), xs, ys, xmax, 1), ink.black, 1.6);
    pts.slice(0, n).forEach(([a, b], i) => {
      const cx = xs(a), cy = ys(b), on = fr.has(i);
      const dot = el('circle', { cx, cy, r: on ? 5.2 : 4, fill: i < 30 ? '#bab9b3' : '#edb344',
        stroke: on ? ink.black : 'white', 'stroke-width': on ? 1.5 : .6, style: 'cursor:pointer' }, g);
      el('title', {}, dot).textContent = `Trial ${trials[i].t} · ${Math.round(b * 100)} refusals · KL ${a.toFixed(3)}`;
      dot.addEventListener('click', () => { sel = i; s.redraw(); });
    });
    const t = trials[sel];
    ring(g, xs(t.kl), ys(t.r), ink.red, 11);
    note(g, x + W, y - 16, `Trial ${t.t} · ${Math.round(t.r * 100)} refusals · KL ${t.kl.toFixed(3)}`, ink.red, 'end', 14);
    detailFor(t);
  }

  function detailFor(t) {
    const dir = t.x.direction_scope;
    info.textContent = `Trial ${t.t} · ${t.t < 30 ? 'random' : 'TPE'} · ${t.s.toFixed(1)} s · ${dir} direction (index ${t.x.direction_index.toFixed(2)}${dir === 'global' ? '' : ', unused'})`;
    clear(mini);
    const bw = 160 / model.L / 2;
    stroke(mini, 'M1,66 H162', ink.grid);
    stroke(mini, 'M1,26 H162', ink.red, 1, { 'stroke-dasharray': '3 4' });
    comp.forEach(([component, , color], j) => {
      const k = kernelOf(t.x, component);
      for (let i = 0; i < model.L; i++) {
        const v = weight(k, i) * 40;
        if (v > 0) el('rect', { x: 1 + (2 * i + j) * bw, y: 66 - v, width: bw - .3, height: v, fill: color }, mini);
      }
      for (const [key, cell] of cells[j]) cell.textContent = k[key].toFixed(2);
    });
  }
  function show(count) {
    n = count;
    sel = n === trials.length ? chosen : n - 1;
    sl.set(n);
    s.redraw();
  }
  return {
    update(state) {
      replay = state === 'replay';
      scrollN = null;
      if (!replay) show(trials.length);
    },
    progress(p) {
      if (!replay) return;
      const count = Math.max(1, Math.round(p * trials.length));
      if (scrollN !== count) {
        scrollN = count;
        show(count);
      }
    },
    resize: s.redraw,
  };
}
