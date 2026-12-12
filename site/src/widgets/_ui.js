// Shared pieces for the Style A widgets: SVG helpers, axes, controls, Pareto + Parzen math.
import { scaleLinear, line, curveStepAfter, curveMonotoneX } from '../d3.js';

export const NS = 'http://www.w3.org/2000/svg';

export function el(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) e.setAttribute(k, v);
  if (parent) parent.append(e);
  return e;
}
export function html(tag, attrs = {}, parent, text) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k === 'style') e.style.cssText = v;
    else e.setAttribute(k, v);
  }
  if (text !== undefined) e.textContent = text;
  if (parent) parent.append(e);
  return e;
}
export const clear = (n) => { while (n.firstChild) n.firstChild.remove(); };
export const scale = (d0, d1, r0, r1) => scaleLinear().domain([d0, d1]).range([r0, r1]);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const fmt = (v, k = 2) => (Math.abs(v) < 1e-9 ? '0' : v.toFixed(k));

/** Standard widget frame: small mono title, serif headline, body, caption. */
export function frame(root, { title, headline, caption }) {
  root.classList.add('widget');
  const t = html('p', { class: 'w-title' }, root, title);
  const h = html('h3', { class: 'w-headline' }, root, headline);
  const body = html('div', { class: 'w-body' }, root);
  const cap = html('p', { class: 'w-caption' }, root, caption ?? '');
  return { t, h, body, cap, set(o) { if (o.title !== undefined) t.textContent = o.title; if (o.headline !== undefined) h.textContent = o.headline; if (o.caption !== undefined) cap.innerHTML = o.caption; } };
}

/** An SVG that fills `parent` and reports its size; call draw(w, h) on resize. */
export function surface(parent, draw) {
  const svg = el('svg', { class: 'w-svg', style: 'position:absolute;inset:0;width:100%;height:100%;overflow:visible' }, parent);
  let w = 0, h = 0;
  const redraw = () => {
    // on phones the svg sits in the flow below the controls (style.css), so measure the svg itself there
    const r = (getComputedStyle(svg).position === 'absolute' ? parent : svg).getBoundingClientRect();
    if (!r.width || !r.height) return;
    w = r.width; h = r.height;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    draw(w, h);
  };
  let pending = 0;
  new ResizeObserver(() => { cancelAnimationFrame(pending); pending = requestAnimationFrame(redraw); }).observe(parent);
  return { svg, redraw, size: () => [w, h] };
}

/** Round tick values from 0 up to max: steps of 1, 2 or 5 times a power of ten, about n of them. */
export function niceTicks(max, n = 4) {
  const raw = max / n, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((v) => v >= raw);
  const out = [];
  for (let t = 0; t <= max + 1e-9; t += step) out.push(+t.toFixed(6));
  return out;
}

/** Thin axes in the TM style: a baseline, a few ticks, mono labels. */
export function axes(g, { x, y, w, h, xs, ys, xticks = [], yticks = [], xlabel, ylabel, xfmt = String, yfmt = String, grid = true }) {
  const C = '#d9d7d1';
  if (grid) for (const t of yticks) el('line', { x1: x, x2: x + w, y1: ys(t), y2: ys(t), stroke: '#eceae5', 'stroke-width': 1 }, g);
  el('line', { x1: x, x2: x + w, y1: y + h, y2: y + h, stroke: C, 'stroke-width': 1 }, g);
  for (const t of xticks) {
    el('line', { x1: xs(t), x2: xs(t), y1: y + h, y2: y + h + 4, stroke: C }, g);
    el('text', { x: xs(t), y: y + h + 18, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#8d8c86' }, g).textContent = xfmt(t);
  }
  for (const t of yticks) el('text', { x: x - 8, y: ys(t) + 3.5, 'text-anchor': 'end', 'font-size': 10.5, fill: '#8d8c86' }, g).textContent = yfmt(t);
  if (xlabel) el('text', { x: x + w, y: y + h + 36, 'text-anchor': 'end', 'font-size': 10.5, fill: '#5c5c58', 'letter-spacing': '.08em' }, g).textContent = xlabel.toUpperCase();
  if (ylabel) el('text', { x, y: y - 14, 'font-size': 10.5, fill: '#5c5c58', 'letter-spacing': '.08em' }, g).textContent = ylabel.toUpperCase();
}

export function slider(parent, { label, min, max, step, value, fmt: f = (v) => v, oninput }) {
  const wrap = html('label', { class: 'slider' }, parent);
  html('span', {}, wrap, label);
  const out = html('output', {}, wrap, f(value));
  const inp = html('input', { type: 'range', min, max, step, value }, wrap);
  inp.addEventListener('input', () => { out.textContent = f(+inp.value); oninput(+inp.value); });
  return { input: inp, set(v) { inp.value = v; out.textContent = f(+v); } };
}

export function pills(parent, items, onpick) {
  const wrap = html('div', { class: 'pill-tabs', role: 'group' }, parent);
  const btns = items.map(([id, label]) => {
    const b = html('button', { type: 'button', 'aria-pressed': 'false' }, wrap, label);
    b.addEventListener('click', () => { set(id); onpick(id); });
    return [id, b];
  });
  function set(id) { for (const [k, b] of btns) b.setAttribute('aria-pressed', String(k === id)); }
  return { set };
}

export function button(parent, label, onclick) {
  const b = html('button', { type: 'button', class: 'w-button' }, parent, label);
  b.addEventListener('click', onclick);
  return b;
}

// ---------------------------------------------------------------- Pareto
export const dominates = (a, b) => a[0] <= b[0] && a[1] <= b[1] && (a[0] < b[0] || a[1] < b[1]);
export function fronts(points) {
  let rest = points.map((_, i) => i);
  const out = [];
  while (rest.length) {
    const f = rest.filter((i) => !rest.some((j) => j !== i && dominates(points[j], points[i])));
    out.push(f);
    rest = rest.filter((i) => !f.includes(i));
  }
  return out;
}
export function hypervolume(points, ref) {
  const pts = points.filter((p) => p[0] < ref[0] && p[1] < ref[1]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let area = 0, best = ref[1];
  for (const [x, y] of pts) if (y < best) { area += (ref[0] - x) * (best - y); best = y; }
  return area;
}
/** Staircase path of a front (minimization), drawn up to the plot edges, via d3's step curve. */
export function staircase(front, xs, ys, xmax, ymax) {
  const p = [...front].sort((a, b) => a[0] - b[0]);
  if (!p.length) return '';
  const pts = [[p[0][0], ymax], ...p, [xmax, p[p.length - 1][1]]];
  return line().x((d) => xs(d[0])).y((d) => ys(d[1])).curve(curveStepAfter)(pts);
}
/** A smooth curve through data points (densities, sparklines), via d3's monotone curve. */
export function curve(points, xs, ys) {
  return line().x((d) => xs(d[0])).y((d) => ys(d[1])).curve(curveMonotoneX)(points);
}

// ---------------------------------------------------------------- Parzen (same rules as tpe.py)
const SQ2 = Math.SQRT2;
const erf = (x) => { // Abramowitz-Stegun 7.1.26
  const s = Math.sign(x); x = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * x);
  return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x));
};
const Phi = (z) => 0.5 * (1 + erf(z / SQ2));
export function parzen(points, d = 1) {
  // points: arrays of coordinates in [0,1]^d
  const n = points.length;
  const sigma = Math.max(0.2 * Math.max(n, 1) ** (-1 / (d + 4)), 1 / Math.min(100, n + 2));
  const mus = [...points, Array(d).fill(0.5)];
  const sig = mus.map((_, i) => (i === n ? 1 : sigma));
  // Each kernel's truncation and scale are constant across the entire grid.
  const offset = mus.map((m, i) => m.map(mu => {
    const s = sig[i];
    return Math.log(s * Math.sqrt(2 * Math.PI)) + Math.log(Math.max(1e-12, Phi((1 - mu) / s) - Phi(-mu / s)));
  }));
  const logk = (x, i, j) => {
    const z = (x - mus[i][j]) / sig[i];
    return -0.5 * z * z - offset[i][j];
  };
  return {
    sigma,
    logpdf(x, multivariate = true) {
      if (multivariate) {
        const ls = mus.map((m, i) => m.reduce((a, mj, j) => a + logk(x[j], i, j), 0));
        const mx = Math.max(...ls);
        return mx + Math.log(ls.reduce((a, v) => a + Math.exp(v - mx), 0) / mus.length);
      }
      let tot = 0;
      for (let j = 0; j < d; j++) {
        const ls = mus.map((m, i) => logk(x[j], i, j));
        const mx = Math.max(...ls);
        tot += mx + Math.log(ls.reduce((a, v) => a + Math.exp(v - mx), 0) / mus.length);
      }
      return tot;
    },
    sample(rand) {
      const i = Math.floor(rand() * mus.length);
      return mus[i].map((m) => {
        for (let k = 0; k < 50; k++) { const v = m + sig[i] * gauss(rand); if (v >= 0 && v <= 1) return v; }
        return clamp(m, 0, 1);
      });
    },
  };
}
export function rng(seed = 1) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
export function gauss(rand) { let u = 0, v = 0; while (!u) u = rand(); while (!v) v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

export const C = {
  good: '#089870', goodSoft: '#cfe7dc', bad: '#ec402c', badSoft: '#f6d5d0', resid: '#0084e4', weight: '#6d4ad9',
  opt: '#fccc50', optInk: '#a86d00', ink: '#1a1a1a', secondary: '#5c5c58', faint: '#8d8c86', rule: '#e3e1dc', grey: '#c9c7c1', paper: '#fbfbfa',
};
