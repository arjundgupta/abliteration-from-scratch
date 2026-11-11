// Ablation in two dimensions: drag x, drag r̂, slide w.
import { el, html, frame, surface, clear, C, slider, fmt } from './_ui.js';

export default function (root) {
  const f = frame(root, { title: 'Directional ablation, in 2-D', headline: "x′ = x − w (r̂ᵀx) r̂" });
  let x = [0.62, 0.55], ang = 1.25, w = 1, drag = null;
  const ctl = html('div', { style: 'position:absolute;left:0;bottom:0;width:min(320px,45%)' }, f.body);
  const sl = slider(ctl, { label: 'ABLATION WEIGHT w', min: 0, max: 1.5, step: 0.01, value: w, fmt: (v) => v.toFixed(2), oninput: (v) => { w = v; s.redraw(); } });
  const read = html('div', { style: `position:absolute;right:0;bottom:0;font:12px/1.7 var(--mono);color:${C.secondary};text-align:right` }, f.body);
  const box = html('div', { style: 'position:absolute;inset:0 0 70px 0' }, f.body);
  const s = surface(box, draw);
  let geo = null;

  function draw(W, H) {
    clear(s.svg);
    const cx = W * 0.42, cy = H * 0.62, sc = Math.min(W, H) * 0.45;
    geo = { cx, cy, sc };
    const P = ([a, b]) => [cx + a * sc, cy - b * sc];
    const r = [Math.cos(ang), Math.sin(ang)];
    const dot = x[0] * r[0] + x[1] * r[1];
    const xp = [x[0] - w * dot * r[0], x[1] - w * dot * r[1]];
    const perp = [-r[1], r[0]];
    // the plane orthogonal to r (what survives)
    const a = P([perp[0] * -1.3, perp[1] * -1.3]), b = P([perp[0] * 1.3, perp[1] * 1.3]);
    el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: '#d9d7d1', 'stroke-dasharray': '4 5' }, s.svg);
    el('text', { x: b[0] + 4, y: b[1] - 6, 'font-size': 10.5, fill: C.faint }, s.svg).textContent = 'everything ⟂ r̂';
    // r axis
    const ra = P([-r[0] * 1.2, -r[1] * 1.2]), rb = P([r[0] * 1.2, r[1] * 1.2]);
    el('line', { x1: ra[0], y1: ra[1], x2: rb[0], y2: rb[1], stroke: C.badSoft, 'stroke-width': 2 }, s.svg);
    arrow(P([0, 0]), P(r.map((v) => v * 0.55)), C.bad, 3);
    const rh = P(r.map((v) => v * 1.2));
    el('circle', { cx: rh[0], cy: rh[1], r: 8, fill: '#fff', stroke: C.bad, 'stroke-width': 2, style: 'cursor:grab', 'data-h': 'r' }, s.svg);
    el('text', { x: rh[0] + 12, y: rh[1] - 8, 'font-size': 13, fill: C.bad }, s.svg).textContent = 'r̂ (drag)';
    // projection
    const proj = P([dot * r[0], dot * r[1]]);
    el('line', { x1: P(x)[0], y1: P(x)[1], x2: P([x[0] - dot * r[0], x[1] - dot * r[1]])[0], y2: P([x[0] - dot * r[0], x[1] - dot * r[1]])[1], stroke: C.bad, 'stroke-dasharray': '3 4', 'stroke-width': 1.4 }, s.svg);
    el('circle', { cx: proj[0], cy: proj[1], r: 3, fill: C.bad }, s.svg);
    // x and x'
    arrow(P([0, 0]), P(x), '#9cc6f0', 2.4);
    arrow(P([0, 0]), P(xp), C.resid, 3.2);
    const xh = P(x);
    el('circle', { cx: xh[0], cy: xh[1], r: 9, fill: '#fff', stroke: C.ink, 'stroke-width': 2.2, style: 'cursor:grab', 'data-h': 'x' }, s.svg);
    el('circle', { cx: xh[0], cy: xh[1], r: 3.5, fill: C.resid }, s.svg);
    el('text', { x: xh[0] + 12, y: xh[1] - 10, 'font-size': 13, fill: '#6aa7e6' }, s.svg).textContent = 'x (drag)';
    const xph = P(xp);
    el('text', { x: xph[0] + 10, y: xph[1] + 18, 'font-size': 13, fill: C.resid, 'font-weight': 600 }, s.svg).textContent = 'x′';
    el('circle', { cx: cx, cy: cy, r: 3, fill: C.ink }, s.svg);
    const after = xp[0] * r[0] + xp[1] * r[1];
    read.innerHTML = `r̂ᵀx  = ${fmt(dot)}<br>r̂ᵀx′ = ${fmt(after)}  = (1 − w)·r̂ᵀx<br><span style="color:${w > 1.001 ? C.bad : w > 0.999 ? C.good : C.faint}">${w > 1.001 ? 'overshoot: the r̂-part flips sign' : w > 0.999 ? 'removed exactly' : 'partly removed'}</span>`;
  }
  function arrow(a, b, col, width) {
    el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: col, 'stroke-width': width, 'stroke-linecap': 'round' }, s.svg);
    const t = Math.atan2(b[1] - a[1], b[0] - a[0]), L = 11;
    el('path', { d: `M${b[0] - L * Math.cos(t - 0.45)},${b[1] - L * Math.sin(t - 0.45)} L${b[0]},${b[1]} L${b[0] - L * Math.cos(t + 0.45)},${b[1] - L * Math.sin(t + 0.45)}`, stroke: col, 'stroke-width': width, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, s.svg);
  }
  s.svg.addEventListener('pointerdown', (e) => { const h = e.target.getAttribute('data-h'); if (h) { drag = h; s.svg.setPointerCapture(e.pointerId); } });
  s.svg.addEventListener('pointermove', (e) => {
    if (!drag || !geo) return;
    const r = s.svg.getBoundingClientRect();
    const px = (e.clientX - r.left - geo.cx) / geo.sc, py = -(e.clientY - r.top - geo.cy) / geo.sc;
    if (drag === 'x') x = [Math.max(-1.1, Math.min(1.1, px)), Math.max(-1.1, Math.min(1.1, py))];
    else ang = Math.atan2(py, px);
    s.redraw();
  });
  s.svg.addEventListener('pointerup', () => { drag = null; });
  f.set({ caption: 'w = 0 leaves x alone, w = 1 removes its r̂-component exactly, and w > 1 pushes it out the other side. Heretic searches w between 0.8 and 1.5 for attention.' });
  return { update(state) { if (state) { w = Number(state); sl.set(w); } s.redraw(); }, resize() { s.redraw(); } };
}
