// Two knobs at once: l(x)/g(x) over (peak position, peak height) of the attention tent,
// computed from the real run's history. Toggle univariate vs multivariate kernels.
import { el, html, frame, surface, clear, C, parzen, fronts, slider, pills, axes, rng } from './_ui.js';

let DX = ['attn.o_proj.max_weight_position', 0.6 * 27, 27];
const DY = ['attn.o_proj.max_weight', 0.8, 1.5];

function goodSet(pts, nGood) {
  const good = [];
  for (const fr of fronts(pts)) {
    if (good.length + fr.length <= nGood) good.push(...fr);
    else { good.push(...fr.sort((a, b) => pts[a][1] - pts[b][1]).slice(0, nGood - good.length)); break; }
    if (good.length >= nGood) break;
  }
  return new Set(good);
}

export default async function (root, ctx) {
  const f = frame(root, { title: 'Multivariate TPE · real history from our run', headline: '' });
  const [runs, model] = await Promise.all([ctx.loadData('runs'), ctx.loadData('model')]);
  DX = ['attn.o_proj.max_weight_position', 0.6 * model.Lm1, model.Lm1];
  const trials = runs.runs.tpe.trials;
  let n = Math.min(60, trials.length), multi = true;
  const ctl = html('div', { class: 'w-row', style: 'position:absolute;left:-4px;top:-10px;right:0;z-index:2;justify-content:space-between' }, f.body);
  const tabs = pills(ctl, [['multi', 'Multivariate'], ['uni', 'Univariate']], (t) => { multi = t === 'multi'; draw(); });
  tabs.set('multi');
  const sw = html('div', { style: 'width:240px' }, ctl);
  slider(sw, { label: 'TRIALS SEEN', min: 31, max: trials.length, step: 1, value: n, fmt: (v) => v, oninput: (v) => { n = v; draw(); } });
  const box = html('div', { style: 'position:absolute;inset:56px 0 0 0' }, f.body);
  const s = surface(box, () => draw());

  function draw() {
    clear(s.svg);
    const [w, h] = s.size();
    if (!w) return;
    const hist = trials.slice(0, n);
    const pts = hist.map((t) => [t.r, t.kl]);
    const good = goodSet(pts, Math.ceil(0.1 * hist.length));
    const U = (t) => [(t.x[DX[0]] - DX[1]) / (DX[2] - DX[1]), (Math.max(0.8, t.x[DY[0]]) - DY[1]) / (DY[2] - DY[1])];
    const l = parzen(hist.filter((_, i) => good.has(i)).map(U), 2);
    const g = parzen(hist.filter((_, i) => !good.has(i)).map(U), 2);
    const m = { l: 44, r: 120, t: 10, b: 40 };
    const W = Math.min(w - m.l - m.r, (h - m.t - m.b) * 1.5), H = h - m.t - m.b;
    const xs = (u) => m.l + u * W, ys = (v) => m.t + (1 - v) * H;
    const G = 36, vals = [];
    for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) {
      const p = [(i + 0.5) / G, (j + 0.5) / G];
      const ll = l.logpdf(p, multi);
      vals.push([i, j, ll - g.logpdf(p, multi), ll]);
    }
    const vs = vals.map((v) => v[2]), lo = Math.min(...vs), hi = Math.max(...vs);
    const lmax = Math.max(...vals.map((v) => v[3]));
    for (const v of vals) {
      const k = (v[2] - lo) / (hi - lo + 1e-9), dens = Math.exp(v[3] - lmax) ** 0.5;
      el('rect', { x: xs(v[0] / G), y: ys((v[1] + 1) / G), width: W / G + 0.6, height: H / G + 0.6, fill: `rgba(231,166,20,${(k ** 1.6) * dens * 0.95})` }, s.svg);
    }
    // TPE never scores the whole grid: it draws 128 candidates from l(x) and keeps the best ratio.
    const r = rng(7 + n);
    const cand = Array.from({ length: 128 }, () => (multi ? l.sample(r) : [l.sample(r)[0], l.sample(r)[1]]));
    let best = null, bs = -Infinity;
    for (const c of cand) { const sc = l.logpdf(c, multi) - g.logpdf(c, multi); if (sc > bs) { bs = sc; best = c; } }
    for (const c of cand) el('circle', { cx: xs(c[0]), cy: ys(c[1]), r: 1.8, fill: C.optInk, opacity: 0.55 }, s.svg);
    axes(s.svg, { x: m.l, y: m.t, w: W, h: H, xs: (v) => xs((v - DX[1]) / (DX[2] - DX[1])), ys: (v) => ys((v - DY[1]) / (DY[2] - DY[1])), xticks: [0, 1, 2, 3].map((k) => Math.round(DX[1] + ((DX[2] - DX[1]) * k) / 3)), yticks: [0.8, 1, 1.2, 1.4], xlabel: 'attn peak position (layer)', ylabel: 'attn peak height', grid: false });
    hist.forEach((t, i) => {
      const [a, b] = U(t);
      if (good.has(i)) el('circle', { cx: xs(a), cy: ys(b), r: 7, fill: '#fff', stroke: C.ink, 'stroke-width': 1.8 }, s.svg);
      el('circle', { cx: xs(a), cy: ys(b), r: good.has(i) ? 3.6 : 3.2, fill: good.has(i) ? C.good : '#9b9993', opacity: good.has(i) ? 1 : 0.6 }, s.svg);
    });
    const bx = xs(best[0]), by = ys(best[1]);
    el('path', { d: `M${bx - 9},${by} L${bx + 9},${by} M${bx},${by - 9} L${bx},${by + 9}`, stroke: C.ink, 'stroke-width': 2.2 }, s.svg);
    const lx = m.l + W + 18;
    const leg = [[C.good, 'good (Pareto-ranked)'], ['#9b9993', 'bad'], [C.opt, 'l/g, faded by l'], [C.optInk, '128 candidates'], [C.ink, '✛ next trial']];
    leg.forEach(([c, t], k) => { el('circle', { cx: lx + 5, cy: m.t + 10 + k * 22, r: 5, fill: c }, s.svg); el('text', { x: lx + 16, y: m.t + 14 + k * 22, 'font-size': 11, fill: C.secondary }, s.svg).textContent = t; });
    f.set({
      headline: multi ? 'One kernel per trial, over both knobs at once.' : 'Independent kernels per knob: the ridge smears into a cross.',
      caption: `After ${n} trials, ${good.size} are "good". Shading is log l(x) − log g(x) over two of the ten knobs. ${multi ? 'Multivariate kernels keep the pairs that worked together.' : 'Univariate kernels forget which height went with which position, so they also like combinations nobody tried.'}`,
    });
  }
  return { update(state) { multi = state !== 'uni'; tabs.set(multi ? 'multi' : 'uni'); draw(); }, resize() { draw(); } };
}
