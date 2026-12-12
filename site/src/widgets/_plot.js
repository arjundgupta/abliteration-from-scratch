// Handwritten guides around measured data. Curves and dots stay at their exact coordinates.
import { el, frame } from './_ui.js';

export const ink = {
  black: '#272522', muted: '#64676e', grey: '#a8a8a4', grid: '#e4e4df',
  red: '#d73232', amber: '#b96a00', green: '#09845f', violet: '#6741d9', blue: '#1971c2',
};

export function plotFrame(root, options) {
  root.classList.add('sketch');
  return frame(root, options);
}

export function note(g, x, y, text, color = ink.black, anchor = 'start', size = 15) {
  const label = el('text', { class: 'hand', x, y, fill: color, 'text-anchor': anchor, 'font-size': size }, g);
  label.textContent = text;
  return label;
}

export function stroke(g, d, color, width = 1.4, attrs = {}) {
  return el('path', { d, fill: 'none', stroke: color, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...attrs }, g);
}

export function arrow(g, x, y, tx, ty, color, bend = 12) {
  const dx = tx - x, dy = ty - y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const mx = x + dx / 2 - dy * bend / len, my = y + dy / 2 + dx * bend / len;
  stroke(g, `M${x},${y} Q${mx},${my} ${tx},${ty}`, color, 1.6);
  const a = Math.atan2(ty - my, tx - mx);
  const tip = (d) => `${tx - 8 * Math.cos(a + d)},${ty - 8 * Math.sin(a + d)}`;
  stroke(g, `M${tip(-0.48)} L${tx},${ty} ${tip(0.48)}`, color, 1.6);
}

export function ring(g, x, y, color, r = 10) {
  return stroke(g, 'M6,-8 C-1,-13 -13,-6 -10,3 S6,12 10,4 Q14,-7 2,-9', color, 1.8,
    { transform: `translate(${x} ${y}) scale(${r / 10})`, 'pointer-events': 'none' });
}

// Horizontal labels leave the plotting area free for data, even in the narrow column.
export function axes(g, { x, y, w, h, xs, ys, xticks, yticks, xlabel, ylabel,
  xfmt = String, yfmt = String, grid = true }) {
  const b = y + h, r = x + w;
  const tick = (x, y, text, anchor) => {
    el('text', { x, y, 'text-anchor': anchor, 'font-size': 12, fill: ink.muted }, g).textContent = text;
  };
  for (const v of yticks) {
    const t = ys(v);
    if (grid && t < b - 1) stroke(g, `M${x},${t} H${r}`, ink.grid, 0.9, { 'stroke-dasharray': '3 5' });
    stroke(g, `M${x - 4},${t} h4`, ink.muted, 1);
    tick(x - 9, t + 4, yfmt(v), 'end');
  }
  for (const v of xticks) {
    const t = xs(v);
    stroke(g, `M${t},${b} v4`, ink.muted, 1);
    tick(t, b + 19, xfmt(v), 'middle');
  }
  stroke(g, `M${x},${y - 3} q-1.2,${h * 0.45} 0,${h + 3} Q${x + w * 0.55},${b + 1.2} ${r + 3},${b}`, ink.black, 1.25);
  if (ylabel) note(g, x - 2, y - 17, ylabel);
  if (xlabel) note(g, r, b + 39, xlabel, ink.black, 'end');
}

export function klScale(values, x, width) {
  const low = Math.min(...values.filter(v => v > 0));
  const lo = Math.log10(low) - 0.045, hi = Math.log10(Math.max(...values)) + 0.07;
  const xs = v => x + width * (Math.log10(Math.max(low, v)) - lo) / (hi - lo);
  const xticks = [0.0001, 0.001, 0.01, 0.1, 1, 10, 100].filter(v => xs(v) <= x + width && v >= low);
  return { xs, xticks, xmax: 10 ** hi };
}
