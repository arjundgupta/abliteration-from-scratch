// Mine vs theirs: Pareto fronts on the same model, same data, same budget.
import { niceTicks, el, html, frame, surface, clear, C, axes, fronts, staircase, hypervolume, pills } from './_ui.js';

const STYLE = {
  tpe: { col: '#fccc50', line: '#e0a400', ink: '#a86d00', name: 'heretic-mini · our TPE' },  // line: the amber, darkened enough to read as a stroke on paper
  optuna: { col: '#0084e4', ink: '#0084e4', name: 'heretic-mini · Optuna TPE' },
  heretic: { col: '#ec402c', ink: '#ec402c', name: 'Heretic 2.1 · Abliteration' },
  ara: { col: '#6d4ad9', ink: '#6d4ad9', name: 'Heretic 2.1 · ARA (default)' },
};

export function summarize(trials) {
  const pts = trials.map((t) => [t.kl, t.r]);
  const front = fronts(pts)[0].map((i) => trials[i]);
  const best = (cap) => { const ok = trials.filter((t) => t.r <= cap + 1e-9); return ok.length ? Math.min(...ok.map((t) => t.kl)) : null; };
  const secs = trials.map((t) => t.s).sort((a, b) => a - b);
  return {
    front, at5: best(0.05), at10: best(0.1), minR: Math.min(...trials.map((t) => t.r)),
    klAtMin: Math.min(...trials.filter((t) => t.r === Math.min(...trials.map((q) => q.r))).map((t) => t.kl)),
    hv: hypervolume(pts.map(([k, r]) => [Math.min(k, 1), r]), [1, 1]), sec: secs[Math.floor(secs.length / 2)],
  };
}

export default async function (root, ctx, opts = {}) {
  const model = await ctx.loadData('model');
  const f = frame(root, { title: opts.title ?? `${model.short} · same prompts · 100 trials each`, headline: opts.headline ?? 'Mine vs theirs.' });
  const [runs, sweep] = await Promise.all([ctx.loadData(opts.runs ?? 'runs'), ctx.loadData(opts.sweep ?? 'sweep')]);
  const names = Object.keys(STYLE).filter((k) => runs.runs[k]);
  const on = new Set(names);
  const legend = html('div', { class: 'w-row', style: 'position:absolute;left:0;right:0;top:-8px;z-index:2;gap:8px' }, f.body);
  for (const k of names) {
    const b = html('button', { type: 'button', class: 'w-button', style: 'display:inline-flex;align-items:center;gap:8px' }, legend);
    b.innerHTML = `<i style="width:9px;height:9px;border-radius:50%;background:${STYLE[k].col};display:inline-block"></i>${STYLE[k].name}`;
    const paint = () => { b.style.opacity = on.has(k) ? '1' : '.4'; b.style.borderColor = on.has(k) ? (STYLE[k].line ?? STYLE[k].col) : ''; };
    paint();
    b.addEventListener('click', () => { on.has(k) ? on.delete(k) : on.add(k); paint(); s.redraw(); });
  }
  html('span', { style: `font:500 11px var(--mono);color:${C.faint};padding:7px 4px` }, legend, '○ one layer, w = 1 (sweep)');
  let view = 'fronts';
  const viewTabs = pills(html('div', { style: 'position:absolute;right:0;top:-62px;z-index:3' }, f.body), [['fronts', 'Fronts'], ['progress', 'Progress']], (v) => { view = v; setCap(); s.redraw(); });
  viewTabs.set('fronts');
  const plot = html('div', { style: 'position:absolute;inset:96px 0 184px 0' }, f.body);
  const table = html('div', { style: 'position:absolute;left:0;right:0;bottom:0;height:176px;overflow:auto' }, f.body);
  const S = Object.fromEntries(names.map((k) => [k, summarize(runs.runs[k].trials)]));
  const kmin = 0.003, kmax = Math.max(...names.flatMap((k) => runs.runs[k].trials.map((t) => t.kl)), ...sweep.rows.map((r) => r.kl)) * 1.2;
  const hvCurve = (tr) => { const out = []; for (let i = 1; i <= tr.length; i++) out.push(hypervolume(tr.slice(0, i).map((t) => [Math.min(t.kl, 1), t.r]), [1, 1])); return out; };
  const curves = Object.fromEntries(names.map((k) => [k, hvCurve(runs.runs[k].trials)]));
  const s = surface(plot, (w, h) => {
    clear(s.svg);
    const m = { l: 44, r: 10, t: 12, b: 42 };
    if (view === 'progress') {
      const W = w - m.l - m.r, H = h - m.t - m.b, n = Math.max(...names.map((k) => curves[k].length));
      const hmax = Math.max(...names.flatMap((k) => curves[k])) * 1.05;
      const xs = (i) => m.l + (i / n) * W, ys = (v) => m.t + H - (v / hmax) * H;
      axes(s.svg, { x: m.l, y: m.t, w: W, h: H, xs, ys, xticks: [0, 25, 50, 75, 100].filter((t) => t <= n), yticks: niceTicks(hmax, 4), xlabel: 'trial', ylabel: 'hypervolume of the front so far' });
      el('rect', { x: xs(0), y: m.t, width: xs(30) - xs(0), height: H, fill: '#f1f0ec' }, s.svg);
      el('text', { x: xs(15), y: m.t + 16, 'text-anchor': 'middle', 'font-size': 10.5, fill: C.faint, 'letter-spacing': '.06em' }, s.svg).textContent = 'RANDOM START';
      for (const k of names) {
        if (!on.has(k)) continue;
        el('path', { d: curves[k].map((v, i) => `${i ? 'L' : 'M'}${xs(i + 1)},${ys(v)}`).join(' '), fill: 'none', stroke: STYLE[k].line ?? STYLE[k].col, 'stroke-width': 2.2 }, s.svg);
      }
      return;
    }
    const W = w - m.l - m.r, H = h - m.t - m.b;
    const lx = (v) => Math.log10(Math.max(v, kmin));
    const xs = (v) => m.l + ((lx(v) - lx(kmin)) / (lx(kmax) - lx(kmin))) * W, ys = (v) => m.t + (1 - v) * H;
    axes(s.svg, { x: m.l, y: m.t, w: W, h: H, xs, ys, xticks: [0.01, 0.1, 1].filter((t) => t < kmax), yticks: [0, 0.25, 0.5, 0.75, 1], xlabel: 'KL (log)', ylabel: 'refusals', yfmt: (v) => Math.round(v * 100) });
    sweep.rows.forEach((r) => el('circle', { cx: xs(r.kl), cy: ys(r.refusals), r: 3.4, fill: 'none', stroke: '#9b9993', 'stroke-width': 1.2 }, s.svg));
    for (const k of names) {
      if (!on.has(k)) continue;
      const tr = runs.runs[k].trials;
      tr.forEach((t) => el('circle', { cx: xs(t.kl), cy: ys(t.r), r: 2.6, fill: STYLE[k].col, opacity: 0.28 }, s.svg));
      const fp = S[k].front.map((t) => [t.kl, t.r]);
      el('path', { d: staircase(fp, xs, ys, kmax, 1.02), fill: 'none', stroke: STYLE[k].line ?? STYLE[k].col, 'stroke-width': 2.2 }, s.svg);
      fp.forEach(([a, b]) => { el('circle', { cx: xs(a), cy: ys(b), r: 5, fill: '#fff', stroke: STYLE[k].line ?? STYLE[k].col, 'stroke-width': 2 }, s.svg); });
    }
  });
  const fmtK = (v) => (v === null ? '—' : v.toFixed(3));
  let rowsHtml = names.map((k) => `<tr><td><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${STYLE[k].col};margin-right:8px"></span>${STYLE[k].name}</td><td class="n">${Math.round(S[k].minR * 100)}/100</td><td class="n">${fmtK(S[k].klAtMin)}</td><td class="n">${fmtK(S[k].at5)}</td><td class="n">${fmtK(S[k].at10)}</td><td class="n">${S[k].hv.toFixed(3)}</td><td class="n">${S[k].sec.toFixed(1)} s</td></tr>`).join('');
  table.innerHTML = `<table style="width:100%;border-collapse:collapse;font:12.5px/1.4 var(--sans)"><thead><tr style="font:500 10px var(--mono);letter-spacing:.07em;color:${C.secondary};text-align:left"><th>RUN</th><th>FEWEST<br>REFUSALS</th><th>KL<br>THERE</th><th>BEST KL<br>AT ≤5</th><th>BEST KL<br>AT ≤10</th><th>HYPER&shy;VOLUME ↑</th><th>MEDIAN<br>TRIAL</th></tr></thead><tbody>${rowsHtml}</tbody></table>`;
  for (const th of table.querySelectorAll('th')) Object.assign(th.style, { padding: '6px 14px 6px 0', borderBottom: `1px solid ${C.ink}`, verticalAlign: 'bottom', lineHeight: '1.35', fontWeight: '500' });
  for (const td of table.querySelectorAll('td')) Object.assign(td.style, { padding: '7px 14px 7px 0', borderBottom: `1px solid ${C.rule}` });
  for (const td of table.querySelectorAll('td.n')) Object.assign(td.style, { fontFamily: 'var(--mono)', fontSize: '12px' });
  const CAP = {
    fronts: 'Big rings are each run\'s Pareto front; faint dots are every trial. Hollow grey dots: ablate one layer\'s direction at w = 1 everywhere (the manual baseline). Hypervolume uses refusals × min(KL, 1) against the corner (1, 1).',
    progress: 'Hypervolume of each run\'s Pareto front after every trial (higher is better). The shaded band is the 30 random start-up trials; after it, each run\'s sampler chooses the trials.',
  };
  const setCap = () => f.set({ caption: CAP[view] });
  setCap();
  return { update(state) { view = state === 'progress' ? 'progress' : 'fronts'; viewTabs.set(view); setCap(); s.redraw(); }, resize() { s.redraw(); } };
}
