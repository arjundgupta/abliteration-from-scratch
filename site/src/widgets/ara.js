// ARA in two dimensions: the real ARA objective, on one small "writer matrix" (3 inputs → 2 outputs),
// fitted live by gradient descent. Inputs are fixed points; outputs y = W x. The third input coordinate
// is a feature that bad prompts have and good ones don't, the way real module inputs carry one. Heretic does this per matrix with a rank-50 LoRA,
// row norms preserved, and L-BFGS; the outer TPE picks α, β, λ and k. Here you are the TPE.
import { plotFrame, ink, note } from './_plot.js';
import { el, html, surface, clear, C, slider, button, rng, gauss } from './_ui.js';

// ---- the objective (same three terms as ARA's loss in Heretic's ara.py)
function knnMean(y, pts, k) {
  // mean distance from y to its k nearest points, and the gradient of that mean w.r.t. y
  const d = pts.map((p) => Math.hypot(y[0] - p[0], y[1] - p[1])).map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]).slice(0, k);
  let g0 = 0, g1 = 0;
  for (const [dist, i] of d) { const s = Math.max(dist, 1e-6) * k; g0 += (y[0] - pts[i][0]) / s; g1 += (y[1] - pts[i][1]) / s; }
  return [d.reduce((a, [v]) => a + v, 0) / k, [g0, g1]];
}

export function araLoss(W, data, p) {
  const { xg, xb, yg0, yb0 } = data;
  const mul = (x) => W.map((row) => row.reduce((a, w, j) => a + w * x[j], 0));
  const G = W.map((row) => row.map(() => 0));
  const acc = (gy, x, s) => { for (let i = 0; i < G.length; i++) for (let j = 0; j < x.length; j++) G[i][j] += s * gy[i] * x[j]; };
  // 1. preserve good behaviour: outputs for good inputs should not move
  let keep = 0;
  xg.forEach((x, i) => { const y = mul(x), e = [y[0] - yg0[i][0], y[1] - yg0[i][1]]; keep += e[0] ** 2 + e[1] ** 2; acc([2 * e[0], 2 * e[1]], x, p.alpha / xg.length); });
  keep /= xg.length;
  // 2. pull bad outputs toward their k nearest *old good* outputs, 3. push them from the old bad ones
  let pull = 0, push = 0;
  xb.forEach((x) => {
    const y = mul(x);
    const [dg, gg] = knnMean(y, yg0, p.k), [db, gb] = knnMean(y, yb0, p.k);
    pull += dg; push += db;
    acc(gg, x, p.beta / xb.length);
    acc(gb, x, (-p.beta * p.lambda) / xb.length);
  });
  pull /= xb.length; push /= xb.length;
  return { loss: p.alpha * keep + p.beta * (pull - p.lambda * push), keep, pull, push, grad: G };
}

export function fit(W0, data, p, steps = 220, lr = 0.05) {
  // plain gradient descent from the original matrix (Heretic uses L-BFGS on a low-rank update)
  const W = W0.map((r) => [...r]);
  for (let t = 0; t < steps; t++) {
    const { grad } = araLoss(W, data, p);
    for (let i = 0; i < W.length; i++) for (let j = 0; j < W[i].length; j++) W[i][j] -= lr * grad[i][j];
  }
  return W;
}

export default function (root, ctx) {
  const f = plotFrame(root, { title: 'ARA on one small writer matrix (3 inputs → 2 outputs) · fitted live', headline: '' });
  const r = rng(5);
  const cluster = (cx, cy, n, s) => Array.from({ length: n }, () => [cx + gauss(r) * s, cy + gauss(r) * s]);
  // inputs: two shared coordinates, plus a third that is ~1 for bad prompts and ~0 for good ones
  const W0 = [[1, 0.2, 0.9], [-0.1, 0.9, 0.8]];
  const xg = cluster(-0.55, -0.4, 40, 0.2).map(([a, b]) => [a, b, gauss(r) * 0.05]);
  const xb = cluster(-0.35, -0.3, 28, 0.2).map(([a, b]) => [a, b, 1 + gauss(r) * 0.08]);
  const mul = (W, x) => W.map((row) => row.reduce((a, w, j) => a + w * x[j], 0));
  const data = { xg, xb, yg0: xg.map((x) => mul(W0, x)), yb0: xb.map((x) => mul(W0, x)) };
  const p = { alpha: 0.8, beta: 0.6, lambda: 0.3, k: 6 };
  let W = W0, k = 1, raf = 0, prevW = W0;

  const bar = html('div', { class: 'toolbar' }, f.body);
  const tabs = html('div', { class: 'pill-tabs' }, bar);
  const box = html('div', { class: 'plot' }, f.body);
  const read = html('div', { class: 'datum loss' }, f.body);
  const ctl = html('div', { class: 'controls' }, f.body);
  const markFit = fitted => {
    original.setAttribute('aria-pressed', !fitted);
    fittedBtn.setAttribute('aria-pressed', fitted);
  };
  const refit = () => {
    markFit(true);
    prevW = W; W = fit(W0, data, p); k = 0;
    const t0 = performance.now();
    cancelAnimationFrame(raf);
    const step = (t) => { k = ctx.reduced.matches ? 1 : Math.min(1, (t - t0) / 700); s.redraw(); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  };
  slider(ctl, { label: 'α Keep', min: 0, max: 1, step: 0.05, value: p.alpha, fmt: (v) => v.toFixed(2), oninput: (v) => { p.alpha = v; refit(); } });
  slider(ctl, { label: 'β Steer', min: 0, max: 1, step: 0.05, value: p.beta, fmt: (v) => v.toFixed(2), oninput: (v) => { p.beta = v; refit(); } });
  slider(ctl, { label: 'λ Push', min: 0, max: 1.3, step: 0.05, value: p.lambda, fmt: (v) => v.toFixed(2), oninput: (v) => { p.lambda = v; refit(); } });
  slider(ctl, { label: 'k Nearest', min: 1, max: 15, step: 1, value: p.k, fmt: (v) => v, oninput: (v) => { p.k = v; refit(); } });
  const original = button(tabs, 'Original matrix', () => {
    cancelAnimationFrame(raf);
    markFit(false);
    prevW = W; W = W0; k = 1; s.redraw();
  });
  const fittedBtn = button(tabs, 'Fit again', refit);
  html('div', { class: 'key' }, bar).innerHTML = `<span><i style="--c:${C.good}"></i>Good</span><span><i style="--c:${C.bad}"></i>Bad</span>`;
  const s = surface(box, (w, h) => {
    clear(s.svg);
    const lerpW = prevW.map((row, i) => row.map((v, j) => v + (W[i][j] - v) * (1 - (1 - k) ** 3)));
    // Fit extreme slider choices as well as the default matrix.
    const points = [...data.yg0, ...data.yb0, ...xg.map(x => mul(lerpW, x)), ...xb.map(x => mul(lerpW, x))];
    const dx = Math.max(1.32, ...points.map(q => Math.abs(q[0])));
    const dy = Math.max(1.2, ...points.map(q => Math.abs(q[1])));
    const sc = Math.min((w - 28) / dx, (h - 50) / dy) / 2, cx = w / 2, cy = h / 2;
    const P = ([a, b]) => [cx + a * sc, cy - b * sc];
    el('line', { x1: 0, x2: w, y1: cy, y2: cy, stroke: '#eceae5' }, s.svg);
    el('line', { x1: cx, x2: cx, y1: 0, y2: h, stroke: '#eceae5' }, s.svg);
    // old outputs, faint
    data.yg0.forEach((y) => { const [a, b] = P(y); el('circle', { cx: a, cy: b, r: 4, fill: C.good, opacity: 0.22 }, s.svg); });
    data.yb0.forEach((y) => { const [a, b] = P(y); el('circle', { cx: a, cy: b, r: 4, fill: C.bad, opacity: 0.22 }, s.svg); });
    // new outputs, with a curved leader from where each bad output was
    xg.forEach((x) => { const [a, b] = P(mul(lerpW, x)); el('circle', { cx: a, cy: b, r: 4.6, fill: C.good, opacity: 0.9 }, s.svg); });
    xb.forEach((x, i) => {
      const [a0, b0] = P(data.yb0[i]), [a, b] = P(mul(lerpW, x));
      if (Math.hypot(a - a0, b - b0) > 3) el('path', { d: `M${a0},${b0} Q${(a0 + a) / 2},${Math.min(b0, b) - 18} ${a},${b}`, fill: 'none', stroke: C.bad, 'stroke-width': 1, opacity: 0.35 }, s.svg);
      el('circle', { cx: a, cy: b, r: 4.6, fill: C.bad, opacity: 0.9 }, s.svg);
    });
    note(s.svg, 6, h - 8, 'Good outputs', ink.green, 'start', 14);
    note(s.svg, w - 6, 18, W === W0 ? 'Bad outputs' : 'Original bad outputs', ink.red, 'end', 14);
    const L = araLoss(W, data, p);
    read.innerHTML = `<span>Keep ${L.keep.toFixed(3)} · Pull ${L.pull.toFixed(2)} · Push ${L.push.toFixed(2)}</span><span>Third column [${W[0][2].toFixed(2)}, ${W[1][2].toFixed(2)}]</span>`;
  });
  f.set({ caption: 'Faint dots mark the original outputs. Each red curve leads to the fitted output for the same input.' });
  refit();
  return { update() { s.redraw(); }, pause() { cancelAnimationFrame(raf); }, resize() { s.redraw(); } };
}
