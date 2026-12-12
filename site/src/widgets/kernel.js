// The weight kernel: two tents over the layers, one per writer matrix.
import { plotFrame, axes, ink, note } from './_plot.js';
import { el, html, surface, clear, C, slider, button, fronts } from './_ui.js';

const COMP = [['attn.o_proj', C.weight, 'Attention'], ['mlp.down_proj', '#a275d1', 'MLP']];

export function weight(k, l) {
  const max = Math.max(0, k.max_weight);
  const d = Math.abs(l - k.max_weight_position);
  if (d > k.min_weight_distance) return 0;
  return max + (d / k.min_weight_distance) * (k.min_weight * max - max);
}
export const kernelOf = (x, c) => ({ max_weight: x[`${c}.max_weight`], max_weight_position: x[`${c}.max_weight_position`], min_weight: x[`${c}.min_weight`], min_weight_distance: x[`${c}.min_weight_distance`] });

export default async function (root, ctx) {
  const f = plotFrame(root, { title: 'Weight kernel · drag the bars', headline: '' });
  const [runs, model, viz] = await Promise.all([ctx.loadData('runs'), ctx.loadData('model'), ctx.loadData('viz')]);
  const L = model.Lm1;
  const trials = runs.runs.tpe.trials;
  const front = fronts(trials.map((t) => [t.kl, t.r]))[0].map((i) => trials[i]).sort((a, b) => a.r - b.r);
  const K = {};
  // start inside Heretic's ranges: peak in [0.6L, L], half-width in [1, 0.6L]
  K['attn.o_proj'] = { max_weight: 1.2, max_weight_position: Math.round(0.72 * L), min_weight: 0.4, min_weight_distance: Math.round(0.35 * L) };
  K['mlp.down_proj'] = { max_weight: 0.5, max_weight_position: Math.round(0.85 * L), min_weight: 0.2, min_weight_distance: Math.round(0.2 * L) };
  const presets = html('div', { class: 'toolbar presets' }, f.body);
  const plot = html('div', { class: 'plot' }, f.body);
  const ctl = html('div', { class: 'controls tents' }, f.body);
  const labels = ['Peak', 'Layer', 'Edge', 'Half-width'];
  const buttons = new Map();
  const sliders = {};
  for (const [c, col, name] of COMP) {
    const col1 = html('div', { class: 'tent' }, ctl);
    html('div', { class: 'hand', style: `grid-column:1/-1;color:${col}` }, col1, name);
    const spec = [['max_weight', c === 'mlp.down_proj' ? -0.25 : 0.8, 1.5, 0.01], ['max_weight_position', 0.6 * L, L, 0.1], ['min_weight', 0, 1, 0.01], ['min_weight_distance', 1, 0.6 * L, 0.1]];
    sliders[c] = {};
    for (const [i, [p, lo, hi, st]] of spec.entries()) {
      sliders[c][p] = slider(col1, { label: labels[i], min: lo, max: hi, step: st, value: K[c][p], fmt: (v) => (p === 'max_weight' && v <= 0 ? 'off' : v.toFixed(2)), oninput: (v) => { selectTrial(null); K[c][p] = v; s.redraw(); } });
      const input = sliders[c][p].input;
      input.title = c + '.' + p;
      input.setAttribute('aria-label', name + ' ' + p.replaceAll('_', ' '));
    }
  }
  front.filter((_, i) => i % Math.ceil(front.length / 4) === 0).slice(0, 4).forEach((t) => {
    const b = button(presets, 'Trial ' + t.t, () => load(t));
    b.title = `${Math.round(t.r * 100)}/100 refusals, KL ${t.kl.toFixed(3)}`;
    buttons.set(t, b);
  });
  const readout = html('span', { class: 'datum' }, presets);
  function selectTrial(t) {
    buttons.forEach((b, q) => b.setAttribute('aria-pressed', q === t));
    readout.textContent = t ? `${Math.round(t.r * 100)}/100 · KL ${t.kl.toFixed(3)}` : 'Custom';
  }
  function load(t) {
    selectTrial(t);
    for (const [c] of COMP) { K[c] = kernelOf(t.x, c); for (const p in K[c]) sliders[c][p].set(K[c][p]); }
    s.redraw();
  }
  let geo = null;
  const s = surface(plot, (w, h) => {
    clear(s.svg);
    const m = { l: 38, r: 14, t: 34, b: 43 };
    geo = { m, w, h };
    const W = w - m.l - m.r, H = h - m.t - m.b;
    const xs = (l) => m.l + ((l + 0.5) / (L + 1)) * W, ys = (v) => m.t + H - (v / 1.6) * H;
    axes(s.svg, { x: m.l, y: m.t, w: W, h: H, xs, ys, xticks: Array.from({ length: Math.floor(L / 5) + 1 }, (_, i) => i * 5), yticks: [0, 0.5, 1, 1.5], xlabel: 'Layer', ylabel: 'Ablation weight' });

    note(s.svg, w - 14, 17, 'Full removal at w = 1', ink.red, 'end', 14);
    const bw = W / (L + 1) / 2 - 1.5;
    for (let l = 0; l <= L; l++) {
      COMP.forEach(([c, col], j) => {
        const v = weight(K[c], l);
        if (v > 0) el('rect', { x: xs(l) - bw - 0.5 + j * (bw + 1), y: ys(v), width: bw, height: m.t + H - ys(v), fill: col, rx: 1.5 }, s.svg);
      });
    }
    el('line', { x1: m.l, x2: m.l + W, y1: ys(1), y2: ys(1), stroke: ink.red, 'stroke-dasharray': '4 4', opacity: .85 }, s.svg);
  });
  // Drag the bars directly: horizontal moves the nearest tent's peak, vertical sets its height.
  s.svg.style.cursor = 'grab';
  s.svg.style.touchAction = 'none';
  let dragC = null;
  const toData = (e) => {
    const r = s.svg.getBoundingClientRect(), { m, w, h } = geo;
    const W = w - m.l - m.r, H = h - m.t - m.b;
    return [((e.clientX - r.left - m.l) / W) * (L + 1) - 0.5, ((m.t + H - (e.clientY - r.top)) / H) * 1.6];
  };
  const dragTo = (e) => {
    const [l, v] = toData(e);
    selectTrial(null);
    const k = K[dragC];
    k.max_weight_position = Math.max(0.6 * L, Math.min(L, l));
    k.max_weight = Math.max(dragC === 'mlp.down_proj' ? -0.25 : 0.8, Math.min(1.5, v));
    for (const p of ['max_weight', 'max_weight_position']) sliders[dragC][p].set(+k[p].toFixed(2));
    s.redraw();
  };
  s.svg.addEventListener('pointerdown', (e) => {
    if (!geo) return;
    const [l] = toData(e);
    dragC = Math.abs(l - K['attn.o_proj'].max_weight_position) <= Math.abs(l - K['mlp.down_proj'].max_weight_position) ? 'attn.o_proj' : 'mlp.down_proj';
    s.svg.setPointerCapture(e.pointerId);
    s.svg.style.cursor = 'grabbing';
    dragTo(e);
  });
  s.svg.addEventListener('pointermove', (e) => { if (dragC) dragTo(e); });
  s.svg.addEventListener('lostpointercapture', () => { dragC = null; s.svg.style.cursor = 'grab'; });
  f.set({ caption: 'Drag a peak to change its layer and height, or select a trial from the Pareto front.' });
  return { update(state) { if (state === 'chosen') { const t = trials.find((q) => q.t === viz.chosen_trial) ?? front[0]; load(t); } s.redraw(); }, resize() { s.redraw(); } };
}
