// ARA in two dimensions: the real ARA objective, on one small "writer matrix" (3 inputs → 2 outputs),
// fitted live by gradient descent. Inputs are fixed points; outputs y = W x. The third input coordinate
// is a feature that bad prompts have and good ones don't, the way real module inputs carry one. Heretic does this per matrix with a rank-50 LoRA,
// row norms preserved, and L-BFGS; the outer TPE picks α, β, λ and k. Here you are the TPE.
import { el, html, frame, surface, clear, C, slider, button, rng, gauss } from './_ui.js';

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
  const f = frame(root, { title: 'ARA on one small writer matrix (3 inputs → 2 outputs) · fitted live', headline: 'Keep good outputs, pull bad ones over, push them away.' });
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

  const ctl = html('div', { style: 'position:absolute;left:0;right:0;bottom:0;display:grid;grid-template-columns:repeat(4,1fr);gap:4px 18px' }, f.body);
  const refit = () => {
    prevW = W; W = fit(W0, data, p); k = 0;
    const t0 = performance.now();
    cancelAnimationFrame(raf);
    const step = (t) => { k = ctx.reduced.matches ? 1 : Math.min(1, (t - t0) / 700); s.redraw(); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  };
  slider(ctl, { label: 'α KEEP GOOD', min: 0, max: 1, step: 0.05, value: p.alpha, fmt: (v) => v.toFixed(2), oninput: (v) => { p.alpha = v; refit(); } });
  slider(ctl, { label: 'β STEER BAD', min: 0, max: 1, step: 0.05, value: p.beta, fmt: (v) => v.toFixed(2), oninput: (v) => { p.beta = v; refit(); } });
  slider(ctl, { label: 'λ OVERCORRECT', min: 0, max: 1.3, step: 0.05, value: p.lambda, fmt: (v) => v.toFixed(2), oninput: (v) => { p.lambda = v; refit(); } });
  slider(ctl, { label: 'k NEIGHBOURS', min: 1, max: 15, step: 1, value: p.k, fmt: (v) => v, oninput: (v) => { p.k = v; refit(); } });
  const bar = html('div', { class: 'w-row', style: 'position:absolute;right:0;top:-6px;z-index:2' }, f.body);
  button(bar, 'Original matrix', () => { prevW = W; W = W0; k = 1; s.redraw(); });
  button(bar, 'Fit again', refit);
  const read = html('div', { style: `position:absolute;left:0;bottom:58px;font:11.5px/1.6 var(--mono);color:${C.secondary}` }, f.body);
  const box = html('div', { style: 'position:absolute;inset:34px 0 92px 0' }, f.body);
  const s = surface(box, (w, h) => {
    clear(s.svg);
    const sc = Math.min(w, h) * 0.38, cx = w / 2, cy = h / 2;
    const P = ([a, b]) => [cx + a * sc, cy - b * sc];
    const lerpW = prevW.map((row, i) => row.map((v, j) => v + (W[i][j] - v) * (1 - (1 - k) ** 3)));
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
    const lab = (pt, t, col) => { const [a0, b] = P(pt); const a = Math.max(70, Math.min(w - 70, a0)); el('text', { x: a, y: b, 'text-anchor': 'middle', 'font-size': 11, fill: col, 'letter-spacing': '.08em', style: 'paint-order:stroke;stroke:#fbfbfa;stroke-width:4px' }, s.svg).textContent = t; };
    lab([-0.95, -0.85], 'GOOD OUTPUTS', C.good);
    lab([0.95, 1.05], w < 520 ? 'OLD BAD (FAINT)' : 'OLD BAD OUTPUTS (FAINT)', C.bad);
    const L = araLoss(W, data, p);
    read.textContent = `keep ${L.keep.toFixed(3)} · pull ${L.pull.toFixed(2)} · push ${L.push.toFixed(2)} · W[:,bad] ${W[0][2].toFixed(2)}, ${W[1][2].toFixed(2)} (was ${W0[0][2]}, ${W0[1][2]})`;
  });
  f.set({ caption: 'Faint dots: the original outputs. Solid: outputs of the fitted matrix. With λ = 0 the bad outputs only join the good cluster; raise λ and they overshoot away from where they were. Raise α and the good outputs stay put; drop it and the whole space is free to move. The fit mostly rewrites the column that reads the bad-prompt feature, which is why good outputs barely move; in a real model that feature is spread over thousands of dimensions, hence a rank-50 update. Heretic\'s TPE tunes exactly these four knobs.' });
  refit();
  return { update() { s.redraw(); }, pause() { cancelAnimationFrame(raf); }, resize() { s.redraw(); } };
}
