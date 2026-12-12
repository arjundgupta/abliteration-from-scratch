// TPE, one knob at a time. The objective is real: refusals left after ablating
// layer x's direction everywhere (our layer sweep), linearly interpolated.
import { el, html, frame, surface, clear, C, axes, parzen, rng, button, slider, curve } from './_ui.js';

const PHASES = ['startup', 'split', 'densities', 'candidates', 'ratio', 'run'];

export default async function (root, ctx) {
  const f = frame(root, { title: 'TPE on one knob · real objective from the layer sweep', headline: '' });
  const sweep = await ctx.loadData('sweep');
  const rows = sweep.rows;
  const XMAX = rows.length - 1;
  const obj = (x) => { const i = Math.min(XMAX - 1, Math.floor(x)), t = x - i; return rows[i].refusals * (1 - t) + rows[i + 1].refusals * t; };
  const N_START = 8;
  let gamma = 0.25, phase = 'startup', showTruth = false, hist = [], cands = [], next = null, rand = rng(11), timer = 0;

  // Keep the demonstration reversible until the reader takes over.
  let manual = false;
  const controls = html('div', { class: 'tpe-controls' }, f.body);
  controls.addEventListener('input', () => { manual = true; });
  controls.addEventListener('click', (e) => { if (e.target.closest('button:not([aria-pressed])')) manual = true; });
  const ctl = html('div', { class: 'w-row' }, controls);
  button(ctl, 'Next trial', () => { stepTPE(); draw(); });
  button(ctl, 'Run 15', () => runN(15));
  button(ctl, 'Reset', () => { reset(); draw(); });
  const truthBtn = button(ctl, 'Show truth', () => { showTruth = !showTruth; truthBtn.setAttribute('aria-pressed', String(showTruth)); draw(); });
  truthBtn.setAttribute('aria-pressed', 'false');
  const gWrap = html('div', {}, controls);
  slider(gWrap, { label: 'γ (SHARE CALLED "GOOD")', min: 0.1, max: 0.5, step: 0.05, value: gamma, fmt: (v) => `${Math.round(v * 100)}%`, oninput: (v) => { gamma = v; prepare(); draw(); } });
  const box = html('div', { style: 'position:relative;flex:1;min-height:0;margin-top:22px' }, f.body);
  const s = surface(box, () => draw());

  function reset() {
    rand = rng(11);
    hist = [];
    for (let i = 0; i < N_START; i++) { const x = rand() * XMAX; hist.push({ x, y: obj(x), kind: 'random' }); }
    prepare();
  }
  function split() {
    const order = hist.map((h, i) => [h.y + i * 1e-9, i]).sort((a, b) => a[0] - b[0]);
    const nGood = Math.max(1, Math.ceil(gamma * hist.length));
    const good = new Set(order.slice(0, nGood).map((p) => p[1]));
    const ystar = (order[nGood - 1][0] + (order[nGood] ? order[nGood][0] : order[nGood - 1][0])) / 2;
    return { good, ystar };
  }
  function prepare() {
    const { good } = split();
    const l = parzen(hist.filter((_, i) => good.has(i)).map((h) => [h.x / XMAX]));
    const g = parzen(hist.filter((_, i) => !good.has(i)).map((h) => [h.x / XMAX]));
    cands = Array.from({ length: 128 }, () => l.sample(rand)[0]);
    let best = -Infinity;
    for (const u of cands) { const sc = l.logpdf([u]) - g.logpdf([u]); if (sc > best) { best = sc; next = u * XMAX; } }
    return { l, g };
  }
  function stepTPE() {
    if (next === null) prepare();
    hist.push({ x: next, y: obj(next), kind: 'tpe' });
    prepare();
  }
  function runN(n) {
    clearInterval(timer);
    let k = 0;
    if (ctx.reduced.matches) { while (k++ < n) stepTPE(); draw(); return; }
    timer = setInterval(() => { stepTPE(); draw(); if (++k >= n) clearInterval(timer); }, 260);
  }

  function draw() {
    clear(s.svg);
    const [w, h] = s.size();
    if (!w) return;
    const pi = PHASES.indexOf(phase);
    const show = { split: pi >= 1, dens: pi >= 2, cands: pi >= 3, ratio: pi >= 4 };
    const { good, ystar } = split();
    const { l, g } = (() => { const gd = hist.filter((_, i) => good.has(i)).map((q) => [q.x / XMAX]); const bd = hist.filter((_, i) => !good.has(i)).map((q) => [q.x / XMAX]); return { l: parzen(gd), g: parzen(bd) }; })();
    const m = { l: 40, r: 12 };
    const W = w - m.l - m.r;
    // short charts (phones): leave a clear gutter between the x-axis ticks and the density panel
    const short = h < 460;
    const top = { y: 18, h: h * (short ? 0.4 : 0.44) };
    const bot = short ? { y: top.y + top.h + 48 } : { y: h * 0.6, h: h * 0.3 };
    if (short) bot.h = h - bot.y - 38;
    const xs = (x) => m.l + (x / XMAX) * W;
    const ys = (v) => top.y + (1 - v) * top.h;
    axes(s.svg, { x: m.l, y: top.y, w: W, h: top.h, xs, ys, xticks: Array.from({ length: Math.floor(XMAX / 5) + 1 }, (_, i) => i * 5), yticks: [0, 0.5, 1], ylabel: 'refusals left (lower is better)', yfmt: (v) => Math.round(v * 100) });
    if (showTruth) el('path', { d: curve(rows.map((r, i) => [i, r.refusals]), xs, ys), fill: 'none', stroke: '#c9c7c1', 'stroke-width': 1.5, 'stroke-dasharray': '4 4' }, s.svg);
    if (show.split) {
      el('line', { x1: m.l, x2: m.l + W, y1: ys(ystar), y2: ys(ystar), stroke: C.bad, 'stroke-dasharray': '5 4', 'stroke-width': 1.3 }, s.svg);
      el('text', { x: m.l + 6, y: ys(ystar) + 15, 'font-size': 10.5, fill: C.bad, style: 'paint-order:stroke;stroke:#fbfbfa;stroke-width:4px' }, s.svg).textContent = `y*: the best ${Math.round(gamma * 100)}% ("good") lie below this line`;
    }
    hist.forEach((q, i) => {
      const isGood = show.split && good.has(i);
      const col = show.split ? (isGood ? C.good : C.grey) : q.kind === 'tpe' ? C.opt : C.grey;
      if (isGood) el('circle', { cx: xs(q.x), cy: ys(q.y), r: 8, fill: '#fff', stroke: C.ink, 'stroke-width': 1.8 }, s.svg);
      el('circle', { cx: xs(q.x), cy: ys(q.y), r: isGood ? 4 : 4.5, fill: col, opacity: 0.9 }, s.svg);
    });
    // density panel
    const N = 200;
    const lv = [], gv = [], rv = [];
    for (let k = 0; k <= N; k++) { const u = k / N; const a = l.logpdf([u]), b = g.logpdf([u]); lv.push(Math.exp(a)); gv.push(Math.exp(b)); rv.push(a - b); }
    const dmax = Math.max(...lv, ...gv) * 1.22;  // headroom: the l(x), g(x) labels stay below the panel's header row
    const yd = (v) => bot.y + bot.h - (v / dmax) * bot.h;
    el('line', { x1: m.l, x2: m.l + W, y1: bot.y + bot.h, y2: bot.y + bot.h, stroke: '#d9d7d1' }, s.svg);
    if (W > 520) el('text', { x: m.l, y: bot.y - 10, 'font-size': 10.5, fill: C.secondary, 'letter-spacing': '.08em' }, s.svg).textContent = 'DENSITIES OVER x';
    if (show.dens) {
      el('path', { d: `M${xs(0)},${bot.y + bot.h} ` + gv.map((v, k) => `L${xs((k / N) * XMAX)},${yd(v)}`).join(' ') + ` L${xs(XMAX)},${bot.y + bot.h}Z`, fill: '#ecebe6', stroke: '#a9a7a1', 'stroke-width': 1.4 }, s.svg);
      el('path', { d: `M${xs(0)},${bot.y + bot.h} ` + lv.map((v, k) => `L${xs((k / N) * XMAX)},${yd(v)}`).join(' ') + ` L${xs(XMAX)},${bot.y + bot.h}Z`, fill: 'rgba(8,152,112,.14)', stroke: C.good, 'stroke-width': 2 }, s.svg);
      const li = lv.indexOf(Math.max(...lv));
      el('text', { x: Math.min(xs((li / N) * XMAX) + 8, m.l + W - 34), y: yd(lv[li]) - 8, 'font-size': 12, fill: C.good, 'font-weight': 600, style: 'paint-order:stroke;stroke:#fbfbfa;stroke-width:4px' }, s.svg).textContent = 'l(x)';
      const gi = gv.indexOf(Math.max(...gv));
      el('text', { x: Math.min(xs((gi / N) * XMAX) + 8, m.l + W - 34), y: yd(gv[gi]) - 8, 'font-size': 12, fill: C.secondary, 'font-weight': 600, style: 'paint-order:stroke;stroke:#fbfbfa;stroke-width:4px' }, s.svg).textContent = 'g(x)';
    }
    if (show.cands) cands.forEach((u) => el('line', { x1: xs(u * XMAX), x2: xs(u * XMAX), y1: bot.y + bot.h + 4, y2: bot.y + bot.h + 14, stroke: C.opt, 'stroke-width': 1.2, opacity: 0.7 }, s.svg));
    if (show.cands) el('text', { x: m.l, y: bot.y + bot.h + 30, 'font-size': 10.5, fill: C.optInk, 'letter-spacing': '.06em' }, s.svg).textContent = '128 CANDIDATES DRAWN FROM l(x)';
    if (show.ratio) {
      const rmin = Math.min(...rv), rmax = Math.max(...rv);
      const yr = (v) => bot.y + bot.h - ((v - rmin) / (rmax - rmin + 1e-9)) * bot.h * 0.95;
      el('path', { d: curve(rv.map((v, k) => [(k / N) * XMAX, v]), xs, yr), fill: 'none', stroke: C.opt, 'stroke-width': 2.2 }, s.svg);
      el('text', { x: m.l + W, y: bot.y - 10, 'text-anchor': 'end', 'font-size': 10.5, fill: C.optInk, 'letter-spacing': '.06em' }, s.svg).textContent = short ? 'AMBER: LOG l − LOG g' : 'AMBER: LOG l(x) − LOG g(x)';
      if (next !== null) {
        el('line', { x1: xs(next), x2: xs(next), y1: top.y, y2: bot.y + bot.h, stroke: C.opt, 'stroke-width': 1.3, 'stroke-dasharray': '2 3' }, s.svg);
        el('circle', { cx: xs(next), cy: top.y + top.h, r: 6, fill: C.opt }, s.svg);
        const right = xs(next) > m.l + W * 0.62;
        el('text', { x: xs(next) + (right ? -9 : 9), y: top.y + top.h - 8, 'text-anchor': right ? 'end' : 'start', 'font-size': 11, fill: C.optInk, style: 'paint-order:stroke;stroke:#fbfbfa;stroke-width:4px' }, s.svg).textContent = `next trial: x = ${next.toFixed(1)}`;
      }
    }
    const nGood = Math.max(1, Math.ceil(gamma * hist.length));
    const best = Math.min(...hist.map((q) => q.y));
    f.set({ headline: HEAD[phase], caption: `${showTruth ? 'The dashed grey curve is the layer sweep, which TPE never sees. ' : ''}${hist.length} trials so far (${N_START} random). γ = ${Math.round(gamma * 100)}% → ${nGood} counted as good. Best so far: ${Math.round(best * 100)}/100 refusals.` });
  }
  const HEAD = {
    startup: '',
    split: '',
    densities: '',
    candidates: '',
    ratio: '',
    run: '',
  };
  reset();
  return {
    update(state) {
      if (!manual && phase === 'run' && state !== 'run') reset();
      phase = PHASES.includes(state) ? state : 'ratio';
      clearInterval(timer);
      if (phase === 'run' && !manual && hist.length < 20) runN(14);
      draw();
    },
    pause() { clearInterval(timer); },
    resize() { draw(); },
  };
}
