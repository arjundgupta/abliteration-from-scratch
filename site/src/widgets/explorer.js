// The loop's output: scrub through the run, click any trial to see what it did.
import { el, html, frame, surface, clear, C, axes, fronts, staircase, slider } from './_ui.js';
import { weight, kernelOf } from './kernel.js';

export default async function (root, ctx) {
  const f = frame(root, { title: 'Pareto explorer · click a trial', headline: '' });
  const [runs, viz, model] = await Promise.all([ctx.loadData('runs'), ctx.loadData('viz'), ctx.loadData('model')]);
  const NL = model.L;
  const trials = runs.runs.tpe.trials;
  let n = trials.length, sel = trials.findIndex((t) => t.t === viz.chosen_trial), timer = 0;
  const left = html('div', { style: 'position:absolute;left:0;top:0;bottom:56px;right:300px' }, f.body);
  const right = html('div', { style: `position:absolute;right:0;top:0;bottom:0;width:280px;border-left:1px solid ${C.rule};padding-left:18px;font:13px/1.5 var(--sans);overflow:auto` }, f.body);
  const sw = html('div', { style: 'position:absolute;left:0;bottom:0;width:calc(100% - 300px)' }, f.body);
  const sl = slider(sw, { label: 'TRIALS SHOWN', min: 1, max: trials.length, step: 1, value: n, fmt: (v) => v, oninput: (v) => { n = v; s.redraw(); } });
  const kmin = 0.003, kmax = Math.max(...trials.map((t) => t.kl)) * 1.3;
  const s = surface(left, draw);

  function draw(w, h) {
    clear(s.svg);
    const m = { l: 44, r: 10, t: 16, b: 44 };
    const W = w - m.l - m.r, H = h - m.t - m.b;
    const lx = (v) => Math.log10(Math.max(v, kmin));
    const xs = (v) => m.l + ((lx(v) - lx(kmin)) / (lx(kmax) - lx(kmin))) * W, ys = (v) => m.t + (1 - v) * H;
    axes(s.svg, { x: m.l, y: m.t, w: W, h: H, xs, ys, xticks: [0.01, 0.1, 1].filter((t) => t < kmax), yticks: [0, 0.5, 1], xlabel: 'KL (log)', ylabel: 'refusals', yfmt: (v) => Math.round(v * 100) });
    const vis = trials.slice(0, n);
    const pts = vis.map((t) => [t.kl, t.r]);
    const fr = fronts(pts)[0];
    el('path', { d: staircase(fr.map((i) => pts[i]), xs, ys, kmax, 1.02), fill: 'none', stroke: C.ink, 'stroke-width': 1.5 }, s.svg);
    vis.forEach((t, i) => {
      const on = fr.includes(i);
      const c = el('circle', { cx: xs(t.kl), cy: ys(t.r), r: on ? 6 : 4.2, fill: on ? '#fff' : i < 30 ? C.grey : C.opt, stroke: on ? C.ink : 'none', 'stroke-width': 2, style: 'cursor:pointer' }, s.svg);
      if (on) el('circle', { cx: xs(t.kl), cy: ys(t.r), r: 2.6, fill: C.optInk, style: 'pointer-events:none' }, s.svg);
      c.addEventListener('click', () => { sel = i; s.redraw(); });
    });
    if (sel >= 0 && sel < n) {
      const t = trials[sel];
      el('circle', { cx: xs(t.kl), cy: ys(t.r), r: 12, fill: 'none', stroke: C.bad, 'stroke-width': 2 }, s.svg);
    }
    detail();
  }

  function detail() {
    right.innerHTML = '';
    const t = trials[sel];
    if (!t) { html('p', { class: 'w-title', style: 'margin:0' }, right, 'REPLAYING THE RUN…'); return; }
    html('p', { class: 'w-title', style: 'margin:0 0 4px' }, right, `TRIAL ${t.t} · ${t.t < 30 ? 'RANDOM' : 'TPE'}`);
    html('p', { style: 'font:400 22px/1.2 var(--serif);margin:0 0 12px' }, right, `${Math.round(t.r * 100)}/100 · KL ${t.kl.toFixed(3)}`);
    const box = html('div', { style: 'height:110px;position:relative;margin:0 0 10px' }, right);
    const k = el('svg', { style: 'width:100%;height:100%' }, box);
    const w = 262, h = 100;
    [['attn.o_proj', C.weight], ['mlp.down_proj', '#b197fc']].forEach(([c, col], j) => {
      const K = kernelOf(t.x, c);
      for (let l = 0; l < NL; l++) {
        const v = weight(K, l), bw = w / NL / 2 - 0.5;
        if (v > 0) el('rect', { x: l * (w / NL) + j * (bw + 0.5), y: h - (v / 1.6) * h, width: bw, height: (v / 1.6) * h, fill: col }, k);
      }
    });
    el('line', { x1: 0, x2: w, y1: h, y2: h, stroke: C.rule }, k);
    el('line', { x1: 0, x2: w, y1: h - h / 1.6, y2: h - h / 1.6, stroke: C.bad, 'stroke-dasharray': '3 3', opacity: 0.5 }, k);
    html('div', { class: 'legend', style: 'margin:0 0 12px' }, right).innerHTML = `<span><i style="background:${C.weight}"></i>attn</span><span><i style="background:#b197fc"></i>mlp</span><span style="color:${C.bad}">--- w = 1</span>`;
    const tbl = html('table', { style: 'width:100%;border-collapse:collapse;font:11.5px/1.4 var(--mono)' }, right);
    for (const [key, v] of Object.entries(t.x)) {
      const tr = html('tr', {}, tbl);
      html('td', { style: `color:${C.secondary};padding:3px 6px 3px 0;border-bottom:1px solid ${C.rule}` }, tr, key.replace('attn.o_proj.', 'attn.').replace('mlp.down_proj.', 'mlp.'));
      html('td', { style: `text-align:right;padding:3px 0;border-bottom:1px solid ${C.rule}` }, tr, typeof v === 'number' ? v.toFixed(2) : v);
    }
    html('p', { style: `margin:10px 0 0;color:${C.faint};font-size:12px` }, right, `${t.s.toFixed(1)} s for this trial`);
  }

  f.set({ headline: 'A hundred trials later: pick your trade-off.', caption: 'Ringed points are the Pareto front. The right panel shows the trial\'s two kernels and raw parameters. Drag the slider to replay the run.' });
  return {
    update(state) {
      clearInterval(timer);
      if (state === 'replay' && !ctx.reduced.matches) {
        n = 1; sel = -1;
        timer = setInterval(() => { n += 1; sl.set(n); if (n >= trials.length) { clearInterval(timer); sel = trials.findIndex((t) => t.t === viz.chosen_trial); } s.redraw(); }, 60);
      } else { n = trials.length; sl.set(n); }
      if (state === 'chosen') sel = trials.findIndex((t) => t.t === viz.chosen_trial);
      s.redraw();
    },
    pause() { clearInterval(timer); },
    resize() { s.redraw(); },
  };
}
