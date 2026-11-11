// The weight kernel: two tents over the layers, one per writer matrix.
import { el, html, frame, surface, clear, C, slider, button, fronts, axes } from './_ui.js';

let L = 27; // index of the last block; set from data/model.json
const COMP = [['attn.o_proj', C.weight, 'attention (o_proj)'], ['mlp.down_proj', '#b197fc', 'MLP (down_proj)']];

export function weight(k, l) {
  const max = Math.max(0, k.max_weight);
  const d = Math.abs(l - k.max_weight_position);
  if (d > k.min_weight_distance) return 0;
  return max + (d / k.min_weight_distance) * (k.min_weight * max - max);
}
export const kernelOf = (x, c) => ({ max_weight: x[`${c}.max_weight`], max_weight_position: x[`${c}.max_weight_position`], min_weight: x[`${c}.min_weight`], min_weight_distance: x[`${c}.min_weight_distance`] });

export default async function (root, ctx) {
  const f = frame(root, { title: 'Weight kernel · drag the bars', headline: 'How hard to ablate, layer by layer.' });
  const [runs, model] = await Promise.all([ctx.loadData('runs'), ctx.loadData('model')]);
  L = model.Lm1;
  const trials = runs.runs.tpe.trials;
  const front = fronts(trials.map((t) => [t.kl, t.r]))[0].map((i) => trials[i]).sort((a, b) => a.r - b.r);
  const K = {
    'attn.o_proj': { max_weight: 1.2, max_weight_position: 19, min_weight: 0.4, min_weight_distance: 8 },
    'mlp.down_proj': { max_weight: 0.5, max_weight_position: 22, min_weight: 0.2, min_weight_distance: 5 },
  };
  // start inside Heretic's ranges: peak in [0.6L, L], half-width in [1, 0.6L]
  K['attn.o_proj'] = { max_weight: 1.2, max_weight_position: Math.round(0.72 * L), min_weight: 0.4, min_weight_distance: Math.round(0.35 * L) };
  K['mlp.down_proj'] = { max_weight: 0.5, max_weight_position: Math.round(0.85 * L), min_weight: 0.2, min_weight_distance: Math.round(0.2 * L) };
  const plot = html('div', { style: 'position:absolute;inset:92px 0 190px 0' }, f.body);
  const presets = html('div', { class: 'w-row', style: 'position:absolute;left:0;right:0;top:-6px' }, f.body);
  html('span', { style: `font:500 11px var(--mono);color:${C.faint};letter-spacing:.06em` }, presets, 'LOAD A PARETO TRIAL:');
  const ctl = html('div', { style: 'position:absolute;left:0;right:0;bottom:0;height:170px;display:grid;grid-template-columns:1fr 1fr;gap:4px 28px' }, f.body);
  const sliders = {};
  for (const [c, col, name] of COMP) {
    const col1 = html('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:6px 14px;align-content:start' }, ctl);
    html('div', { style: `grid-column:1/-1;font:500 11px var(--mono);color:${col};letter-spacing:.06em` }, col1, `● ${name.toUpperCase()}`);
    const spec = [['max_weight', c === 'mlp.down_proj' ? -0.25 : 0.8, 1.5, 0.01], ['max_weight_position', 0.6 * L, L, 0.1], ['min_weight', 0, 1, 0.01], ['min_weight_distance', 1, 0.6 * L, 0.1]];
    sliders[c] = {};
    for (const [p, lo, hi, st] of spec) {
      sliders[c][p] = slider(col1, { label: p, min: lo, max: hi, step: st, value: K[c][p], fmt: (v) => (p === 'max_weight' && v <= 0 ? 'off (0)' : v.toFixed(2)), oninput: (v) => { K[c][p] = v; s.redraw(); } });
    }
  }
  front.filter((_, i) => i % Math.ceil(front.length / 4) === 0).slice(0, 4).forEach((t) => {
    button(presets, `#${t.t} · ${Math.round(t.r * 100)}/100 · KL ${t.kl.toFixed(3)}`, () => load(t));
  });
  function load(t) {
    for (const [c] of COMP) { K[c] = kernelOf(t.x, c); for (const p in K[c]) sliders[c][p].set(K[c][p]); }
    s.redraw();
  }
  let geo = null;
  const s = surface(plot, (w, h) => {
    clear(s.svg);
    const m = { l: 34, r: 8, t: 26, b: 34 };
    geo = { m, w, h };
    const W = w - m.l - m.r, H = h - m.t - m.b;
    const xs = (l) => m.l + ((l + 0.5) / (L + 1)) * W, ys = (v) => m.t + H - (v / 1.6) * H;
    axes(s.svg, { x: m.l, y: m.t, w: W, h: H, xs, ys, xticks: Array.from({ length: Math.floor(L / 5) + 1 }, (_, i) => i * 5), yticks: [0, 0.5, 1, 1.5], xlabel: 'layer', ylabel: 'ablation weight w' });
    el('line', { x1: m.l, x2: m.l + W, y1: ys(1), y2: ys(1), stroke: C.bad, 'stroke-dasharray': '3 4', opacity: 0.6 }, s.svg);
    el('text', { x: m.l + 6, y: ys(1) - 6, 'font-size': 10.5, fill: C.bad, style: 'paint-order:stroke;stroke:#fbfbfa;stroke-width:4px' }, s.svg).textContent = 'w = 1: removed exactly';
    const bw = W / (L + 1) / 2 - 1.5;
    for (let l = 0; l <= L; l++) {
      COMP.forEach(([c, col], j) => {
        const v = weight(K[c], l);
        if (v > 0) el('rect', { x: xs(l) - bw - 0.5 + j * (bw + 1), y: ys(v), width: bw, height: m.t + H - ys(v), fill: col, rx: 1.5 }, s.svg);
      });
    }
  });
  // Drag the bars directly: horizontal moves the nearest tent's peak, vertical sets its height.
  s.svg.style.cursor = 'grab';
  let dragC = null;
  const toData = (e) => {
    const r = s.svg.getBoundingClientRect(), { m, w, h } = geo;
    const W = w - m.l - m.r, H = h - m.t - m.b;
    return [((e.clientX - r.left - m.l) / W) * (L + 1) - 0.5, ((m.t + H - (e.clientY - r.top)) / H) * 1.6];
  };
  const dragTo = (e) => {
    const [l, v] = toData(e);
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
  s.svg.addEventListener('pointerup', () => { dragC = null; s.svg.style.cursor = 'grab'; });
  f.set({ caption: 'Drag on the chart to move the nearest tent (left-right: peak position, up-down: height), or use the sliders for edge height and half-width. Layers outside a tent are left untouched. The buttons load tents the optimizer actually found.' });
  return { update(state) { if (state === 'chosen') { const t = trials.find((q) => q.t === runs.chosenTrial) ?? front[0]; load(t); } s.redraw(); }, resize() { s.redraw(); } };
}
