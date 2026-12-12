// Hero: the refusal direction in one picture, from real data. 100 held-out harmless prompts (green, stacked above the
// line) and 100 harmful ones (red, below), placed by their position along r̂ at block 15: 0 is the average harmless
// prompt, 1 the average harmful one. On load the harmful prompts slide onto the harmless side as the edit is applied;
// faint rings keep where they started. With reduced motion it shows the finished picture.
import { el, frame, surface, clear, C } from './_ui.js';

const LO = -0.32, HI = 1.97;
const T_IN = 300, T_IN_SPAN = 900, T_MOVE = 2700, T_MOVE_SPAN = 1900, T_END = T_MOVE + T_MOVE_SPAN + 350;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const clamp01 = (t) => Math.max(0, Math.min(1, t));
const CAPS = { 'font-size': 10.5, 'letter-spacing': '.08em' };

// a beeswarm away from the axis: each dot takes the smallest offset at which it touches no dot already placed
function swarm(xs, d) {
  const order = xs.map((x, i) => i).sort((a, b) => xs[a] - xs[b]);
  const placed = [], off = new Array(xs.length);
  for (const i of order) {
    const x = xs[i], near = placed.filter((p) => Math.abs(p.x - x) < d);
    const cands = [d / 2, ...near.map((p) => p.y + Math.sqrt(d * d - (p.x - x) ** 2))].sort((a, b) => a - b);
    const y = cands.find((c) => near.every((p) => (p.x - x) ** 2 + (p.y - c) ** 2 >= d * d - 0.01));
    placed.push({ x, y }); off[i] = y;
  }
  return off;
}

export default async function (root, ctx) {
  const f = frame(root, { title: '', headline: '' });
  const S = (await ctx.loadData('viz')).strip;
  let start = 0, raf = 0, T = Infinity, view = null;

  const s = surface(f.body, draw);
  function draw(w, h) {
    clear(s.svg);
    const m = { l: 8, r: 8, t: 50, b: 40 };
    const x0 = m.l, x1 = w - m.r, axisY = m.t + (h - m.t - m.b) / 2, half = (h - m.t - m.b) / 2 - 6;
    const xs = (v) => x0 + ((v - LO) / (HI - LO)) * (x1 - x0);
    // the largest dot size (up to 4.6) at which the tallest stack still fits in its half
    const layout = (r) => {
      const d = 2 * r + 0.7;
      const L = { gb: swarm(S.good.map(xs), d), ga: swarm(S.good_after.map(xs), d), bb: swarm(S.bad.map(xs), d), ba: swarm(S.bad_after.map(xs), d) };
      return { L, top: Math.max(...Object.values(L).flat()) + r };
    };
    let lo = 1.5, hi = 4.6;
    if (layout(hi).top <= half) lo = hi;
    else for (let k = 0; k < 9; k++) { const mid = (lo + hi) / 2; if (layout(mid).top <= half) lo = mid; else hi = mid; }
    const r = lo, lay = layout(r).L;
    const g = el('g', {}, s.svg);
    // guides: 0, halfway, 1
    for (const [v, label, anchor, dash] of [[0, '0 · THE AVERAGE HARMLESS PROMPT', 'middle', '2 4'], [0.5, 'HALFWAY', 'middle', '5 4'], [1, '1 · THE AVERAGE HARMFUL PROMPT', 'middle', '2 4']]) {
      el('line', { x1: xs(v), x2: xs(v), y1: m.t - 14, y2: h - m.b + 6, stroke: v === 0.5 ? C.faint : C.rule, 'stroke-width': 1, 'stroke-dasharray': dash }, g);
      el('text', { x: xs(v), y: h - m.b + 20, 'text-anchor': anchor, fill: C.faint, ...CAPS }, g).textContent = label;
    }
    el('line', { x1: x0, x2: x1, y1: axisY, y2: axisY, stroke: C.grey, 'stroke-width': 1 }, g);
    el('text', { x: x1, y: h - 4, 'text-anchor': 'end', fill: C.secondary, ...CAPS }, g).innerHTML = 'POSITION ALONG THE REFUSAL DIRECTION <tspan font-style="italic" letter-spacing="0">r̂</tspan>, BLOCK 15';
    // which pile is which, on the left of each half
    el('text', { x: x0, y: m.t - 2, fill: C.good, ...CAPS }, g).textContent = '↑ 100 HARMLESS PROMPTS';
    el('text', { x: x0, y: h - m.b + 2, fill: C.bad, ...CAPS }, g).textContent = '↓ 100 HARMFUL PROMPTS';
    // the state and the readout, top right
    const state = el('text', { x: x1, y: 14, 'text-anchor': 'end', fill: C.ink, 'font-size': 15 }, g);
    const read = el('text', { x: x1, y: 36, 'text-anchor': 'end', fill: C.secondary, 'font-size': 13 }, g);
    // where the harmful prompts started, and the move, both shown once the edit is applied
    const ghosts = el('g', { opacity: 0 }, g);
    const arrow = el('g', { opacity: 0 }, g);
    const bx = S.bad.reduce((a, v) => a + v, 0) / S.bad.length;
    // the arrow runs under the starting positions, to the right of where the harmful prompts end up
    const ay = axisY + Math.max(...lay.bb) + 34, ex = Math.max(...S.bad_after.map(xs)) + 22;
    el('path', { d: `M ${xs(bx)} ${ay} Q ${(xs(bx) + ex) / 2} ${ay + 24} ${ex} ${ay + 4}`, fill: 'none', stroke: C.bad, 'stroke-width': 1.4, 'marker-end': 'url(#hero-head)' }, arrow);
    const defs = el('defs', {}, s.svg);
    const mk = el('marker', { id: 'hero-head', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
    el('path', { d: 'M 0 1 L 9 5 L 0 9 z', fill: C.bad }, mk);
    el('text', { x: (xs(bx) + ex) / 2, y: ay + 36, 'text-anchor': 'middle', fill: C.bad, 'font-size': 13, 'font-style': 'italic' }, arrow).textContent = 'the edit';
    // the dots
    const dots = [];
    const add = (vb, va, ob, oa, sign, color) => vb.forEach((v, i) => {
      const b = { x: xs(v), y: axisY + sign * ob[i] }, a = { x: xs(va[i]), y: axisY + sign * oa[i] };
      if (sign > 0) el('circle', { cx: b.x, cy: b.y, r: r - 0.6, fill: 'none', stroke: C.bad, 'stroke-width': 1 }, ghosts);
      dots.push({ b, a, sign, c: el('circle', { r, fill: color }, g) });
    });
    add(S.good, S.good_after, lay.gb, lay.ga, -1, C.good);
    add(S.bad, S.bad_after, lay.bb, lay.ba, 1, C.bad);
    // the order they appear in (left to right) and a small stagger for the move (farthest first)
    [...dots].sort((p, q) => p.b.x - q.b.x).forEach((p, k) => { p.inAt = T_IN + (k / dots.length) * T_IN_SPAN; });
    dots.forEach((p) => { p.moveAt = T_MOVE + (p.sign > 0 ? clamp01((p.b.x - xs(0)) / (xs(1.5) - xs(0))) * 260 : 120); });
    view = { dots, ghosts, arrow, state, read, half: xs(0.5), axisY };
    render();
  }

  function render() {
    if (!view) return;
    const { dots, ghosts, arrow, state, read, axisY } = view;
    let past = 0;
    for (const p of dots) {
      const k = ease(clamp01((T - p.moveAt) / T_MOVE_SPAN));
      const x = p.b.x + (p.a.x - p.b.x) * k, y = p.b.y + (p.a.y - p.b.y) * k;
      const t = clamp01((T - p.inAt) / 380), rise = 1 - ease(t);
      p.c.setAttribute('cx', x);
      p.c.setAttribute('cy', y + (axisY - y) * rise);
      p.c.setAttribute('opacity', (0.82 * t).toFixed(3));
      if (p.sign > 0 && x > view.half) past++;
    }
    const moved = clamp01((T - T_MOVE) / (T_MOVE_SPAN + 260));
    ghosts.setAttribute('opacity', (0.38 * ease(moved)).toFixed(3));
    arrow.setAttribute('opacity', ease(clamp01((T - T_MOVE - 500) / 900)).toFixed(3));
    const done = T >= T_END;
    state.textContent = T < T_MOVE ? 'The original model' : 'After the edit';
    read.innerHTML = `harmful prompts past halfway <tspan fill="${C.bad}">${past}</tspan>/100 · refused <tspan fill="${C.bad}">${done ? 40 : 100}</tspan>/100`;
  }

  function tick(now) {
    T = now - start;
    render();
    if (T < T_END) raf = requestAnimationFrame(tick);
  }
  function play() {
    cancelAnimationFrame(raf);
    if (ctx.reduced.matches) { T = Infinity; render(); return; }
    start = performance.now(); T = 0; render();
    raf = requestAnimationFrame(tick);
  }
  return {
    update(state) { if (state === 'final') { cancelAnimationFrame(raf); T = Infinity; render(); } else play(); },
    pause() { cancelAnimationFrame(raf); T = Infinity; render(); },
    resize() { s.redraw(); },
  };
}
