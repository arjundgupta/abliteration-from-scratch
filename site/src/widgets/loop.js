// The whole loop, Tinker-style: lanes, numbered steps, a tooltip card.
import { el, html, frame, surface, clear, C } from './_ui.js';

const STEPS = [
  { n: 1, call: 'refusal_directions()', lane: 'model', text: 'Once, before any trial: run 400 + 400 prompts, read the residual stream at the last token, and take the difference of means at every layer.' },
  { n: 2, call: 'sampler.ask()', lane: 'opt', text: 'The optimizer proposes ten numbers: which direction, and how hard to ablate it at each layer, for attention and for the MLP.' },
  { n: 3, call: 'editor.apply(params)', lane: 'model', text: 'Turn the numbers into rank-1 adapters on o_proj and down_proj in every block. No weights are overwritten.' },
  { n: 4, call: 'scorer()', lane: 'score', text: 'Generate on 100 harmful prompts and count refusals; compare first-token distributions on 100 harmless prompts (KL). This is almost all of a trial\'s time.' },
  { n: 5, call: 'sampler.tell(x, y)', lane: 'opt', text: 'Record (params, refusals, KL), remove the adapters, and go back to step 2. After 100 trials, print the Pareto front and let a human choose.' },
];

export default function (root, ctx) {
  const f = frame(root, { title: 'How heretic-mini works', headline: '' });
  f.h.remove();
  const head = html('div', { style: 'display:flex;justify-content:space-between;margin:0 0 4px' }, f.body);
  head.innerHTML = `<span class="lane-label" style="color:${C.bad}"><span style="color:${C.secondary}">Prompts</span></span><span class="lane-label" style="color:${C.resid}"><span style="color:${C.secondary}">Optimizer loop</span></span><span class="lane-label" style="color:${C.good}"><span style="color:${C.secondary}">Model + scorer calls</span></span><span class="lane-label" style="color:${C.opt}"><span style="color:${C.secondary}">State</span></span>`;
  const card = html('div', { class: 'tooltip-card', style: 'left:50%;transform:translateX(-50%);bottom:54px' }, f.body);
  // Tinker-style pager: progress pill, one dot per step, pause.
  const pager = html('div', { class: 'pager', style: 'position:absolute;left:50%;bottom:0;transform:translateX(-50%)' }, f.body);
  const pill = html('div', { class: 'pager-pill' }, pager);
  const track = html('span', { class: 'pager-track' }, pill);
  const fill = html('i', {}, track);
  const dots = STEPS.map((st) => {
    const d = html('button', { type: 'button', class: 'pager-dot', 'aria-label': `Step ${st.n}` }, pill);
    d.addEventListener('click', () => { autoplay = false; pauseBtn.setAttribute('aria-pressed', 'true'); icon(); show(st.n); });
    return d;
  });
  const pauseBtn = html('button', { type: 'button', class: 'pager-pause', 'aria-label': 'Pause', 'aria-pressed': 'false' }, pager);
  const icon = () => { pauseBtn.innerHTML = autoplay ? '<svg width="14" height="14" viewBox="0 0 14 14"><rect x="3" y="2" width="3" height="10" rx="1"/><rect x="8" y="2" width="3" height="10" rx="1"/></svg>' : '<svg width="14" height="14" viewBox="0 0 14 14"><path d="M4 2 L12 7 L4 12 Z"/></svg>'; };
  pauseBtn.addEventListener('click', () => { autoplay = !autoplay; pauseBtn.setAttribute('aria-pressed', String(!autoplay)); icon(); if (autoplay) cycle(); else clearTimeout(cycleT); });
  let autoplay = false, cycleT = 0;
  function paintPager() {
    dots.forEach((d, i) => d.toggleAttribute('data-on', i + 1 === active));
    fill.style.width = `${(Math.max(active, 1) / STEPS.length) * 100}%`;
  }
  function show(n) { active = n; paintPager(); s.redraw(); }
  function cycle() {
    clearTimeout(cycleT);
    if (!autoplay) return;
    cycleT = setTimeout(() => { show(active >= STEPS.length ? 1 : active + 1); cycle(); }, 2800);
  }
  let active = 0, tick = 0, timer = 0, wasCompact = null;
  const s = surface(f.body, draw);
  const hist = [];
  for (let i = 0; i < 40; i++) hist.push([Math.random(), Math.random() * Math.random()]);

  function draw(w, h) {
    clear(s.svg);
    // phones: no lane legend or floating card (the card text becomes the caption), tighter columns
    const compact = w < 560;
    card.style.display = compact ? 'none' : '';
    head.style.display = compact ? 'none' : 'flex';
    const top = compact ? 0 : 40, bot = compact ? h - 30 : h - 180;
    const colX = compact ? [30, 96, 0, 0] : [0.12 * w, 0.37 * w, 0.62 * w, 0.84 * w];
    // prompts grid
    const cs = compact ? 9 : Math.min(26, (w * 0.2) / 4.6), gap = compact ? 3 : 4;
    const gy = compact ? 14 : top + 30;
    for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) {
      el('rect', { x: colX[0] - 2 * cs - 1.5 * gap + c * (cs + gap), y: gy + r * (cs + gap), width: cs, height: cs, rx: 2, fill: r < 3 ? (active === 1 ? '#bfe3d3' : '#e3efe9') : (active === 1 ? '#f2b8b0' : '#f7e3e0') }, s.svg);
    }
    el('text', { x: colX[0], y: gy + 6 * (cs + gap) + (compact ? 12 : 18), 'text-anchor': 'middle', 'font-size': compact ? 9.5 : 10.5, fill: C.faint }, s.svg).textContent = compact ? '400 + 400' : '400 GOOD · 400 BAD';
    // loop line
    const ys = compact ? [0, 1, 2, 3, 4].map((i) => 24 + (i * (bot - 24)) / 4) : [top + 50, top + 50 + (bot - top - 50) * 0.25, top + 50 + (bot - top - 50) * 0.5, top + 50 + (bot - top - 50) * 0.75, bot];
    const lx = colX[1], back = compact ? 26 : 70;
    const sx = compact ? Math.round(w * 0.75) : colX[3] - 50, sw = w - sx - 4;
    el('path', { d: `M${lx},${ys[1]} L${lx},${ys[4]} M${lx},${ys[4]} L${lx - back},${ys[4]} L${lx - back},${ys[1]} L${lx - 12},${ys[1]}`, stroke: C.resid, 'stroke-width': 2.4, fill: 'none' }, s.svg);
    el('path', { d: `M${lx - 20},${ys[1] - 6} L${lx - 12},${ys[1]} L${lx - 20},${ys[1] + 6}`, stroke: C.resid, 'stroke-width': 2.4, fill: 'none' }, s.svg);
    el('line', { x1: colX[0] + 2 * cs + 10, x2: lx, y1: ys[0], y2: ys[0], stroke: active === 1 ? C.bad : '#e1dfd9', 'stroke-width': 2.4 }, s.svg);
    STEPS.forEach((st, i) => {
      const y = ys[i];
      const on = active === st.n || active === 0;
      const endX = compact ? sx - 10 : colX[2] + 60;
      // horizontal call line
      el('line', { x1: lx, x2: compact ? endX : colX[3] - 60, y1: y, y2: y, stroke: active === st.n ? C.resid : '#e1dfd9', 'stroke-width': active === st.n ? 2.4 : 1.4 }, s.svg);
      el('text', compact ? { x: lx + 44, y: y - 7, 'font-size': 10, fill: active === st.n ? C.resid : C.secondary } : { x: colX[2] + 40, y: y - 8, 'text-anchor': 'end', 'font-size': 12.5, fill: active === st.n ? C.resid : C.secondary }, s.svg).textContent = st.call;
      // node
      el('circle', { cx: lx, cy: y, r: active === st.n ? 10 : 7, fill: active === st.n ? '#fff' : C.resid, stroke: C.resid, 'stroke-width': 2.4 }, s.svg);
      if (active === st.n) el('circle', { cx: lx, cy: y, r: 5, fill: C.resid }, s.svg);
      // numbered marker
      const bx = lx + (compact ? 30 : 44);
      el('circle', { cx: bx, cy: y, r: compact ? 10 : 12, fill: active === st.n ? C.ink : '#fff', stroke: active === st.n ? C.ink : '#d9d7d1', 'stroke-width': 1.4 }, s.svg);
      el('text', { x: bx, y: y + 4, 'text-anchor': 'middle', 'font-size': 11.5, fill: active === st.n ? '#fff' : C.secondary, 'font-weight': 600 }, s.svg).textContent = st.n;
      // endpoint dot on the call lane
      el('circle', { cx: endX, cy: y, r: 6, fill: on && active === st.n ? C.good : '#fff', stroke: C.good, 'stroke-width': 2 }, s.svg);
    });
    // state column: model weights, scorer, history
    const lab = (y, t) => { el('text', { x: sx, y: y - 8, 'font-size': 11, fill: C.secondary }, s.svg).textContent = t; };
    lab(ys[0], 'Directions');
    for (let i = 0; i < 12; i++) el('rect', { x: sx + i * (sw / 12), y: ys[0] - 2, width: sw / 12 - 3, height: 16, rx: 2, fill: active === 1 ? (i > 5 && i < 10 ? C.bad : C.badSoft) : '#ecebe7' }, s.svg);
    lab(ys[2], compact ? 'Adapters' : 'Model + adapters');
    for (let i = 0; i < 12; i++) el('rect', { x: sx + i * (sw / 12), y: ys[2] - 2, width: sw / 12 - 3, height: 22, rx: 2, fill: active === 3 && i > 3 && i < 11 ? C.weight : '#ecebe7', opacity: active === 3 ? 0.35 + 0.6 * Math.max(0, 1 - Math.abs(i - 8) / 5) : 1 }, s.svg);
    lab(ys[3], 'Scores');
    [0.9, 0.06].forEach((v, i) => el('rect', { x: sx, y: ys[3] + i * 14 - 2, width: Math.max(4, v * sw), height: 10, rx: 2, fill: active === 4 ? (i ? C.resid : C.bad) : '#ecebe7' }, s.svg));
    lab(ys[4], 'History');
    const n = active === 5 ? 40 : 24;
    hist.slice(0, n).forEach(([a, b], i) => el('circle', { cx: sx + 6 + a * (sw - 12), cy: ys[4] + 6 + b * 30, r: 3, fill: active === 5 && i === n - 1 ? C.opt : active === 5 ? '#f0cf86' : '#dddbd5' }, s.svg));
    if (active === 2) {
      lab(ys[1], 'Ten numbers');
      for (let i = 0; i < 10; i++) el('rect', { x: sx + i * (sw / 10), y: ys[1] - 2, width: sw / 10 - 3, height: 16, rx: 2, fill: C.opt, opacity: 0.4 + (i % 3) * 0.2 }, s.svg);
    }
    // travelling pulse in the overview
    if (active === 0) {
      const k = (tick % 100) / 100, y = ys[1] + k * (ys[4] - ys[1]);
      el('circle', { cx: lx, cy: y, r: 5, fill: '#fff', stroke: C.resid, 'stroke-width': 2 }, s.svg);
    }
    card.textContent = active ? STEPS[active - 1].text : 'Step 1 happens once. Steps 2 to 5 repeat for every trial, 100 times.';
    if (compact !== wasCompact || compact) f.set({ caption: compact ? card.textContent : '' });
    wasCompact = compact;
  }

  return {
    update(state) {
      const n = Number(state ?? 0);
      clearInterval(timer);
      clearTimeout(cycleT);
      if (n === 0) {
        // overview: walk through the five steps on its own, like Tinker's diagram
        autoplay = !ctx.reduced.matches;
        pauseBtn.setAttribute('aria-pressed', String(!autoplay));
        icon();
        show(1);
        cycle();
      } else {
        autoplay = false;
        pauseBtn.setAttribute('aria-pressed', 'true');
        icon();
        show(n);
      }
    },
    pause() { clearInterval(timer); clearTimeout(cycleT); },
    resize() { s.redraw(); },
  };
}
