// The layer sweep (Step 4, the manual way): ablate one layer's direction at w = 1 everywhere, for every layer.
// Two views of the same 36 (or L) measurements: refusals by layer, and refusals against KL.
import { el, html, frame, surface, clear, C, axes, pills, curve } from './_ui.js';

export default async function (root, ctx) {
  const [sweep, model] = await Promise.all([ctx.loadData('sweep'), ctx.loadData('model')]);
  const rows = sweep.rows;
  const f = frame(root, { title: `Layer sweep · ${model.short} · one edit per layer, w = 1 everywhere`, headline: '' });
  let view = 'layers', hover = null;
  const tabs = pills(html('div', { style: 'position:absolute;left:-4px;top:-8px;z-index:2' }, f.body), [['layers', 'By layer'], ['scatter', 'Refusals vs KL']], (v) => { view = v; set(); });
  const tip = html('div', { class: 'tooltip-card', style: 'display:none;pointer-events:none;font-size:12.5px;padding:8px 10px' }, f.body);
  const box = html('div', { style: 'position:absolute;inset:44px 0 0 0' }, f.body);
  const good = (r) => r.refusals <= 0.3;
  const s = surface(box, (w, h) => {
    clear(s.svg);
    const m = { l: 44, r: 14, t: 26, b: 46 };
    const W = w - m.l - m.r, H = h - m.t - m.b;
    const ys = (v) => m.t + (1 - v) * H;
    let xs;
    if (view === 'layers') {
      xs = (l) => m.l + (l / (rows.length - 1)) * W;
      axes(s.svg, { x: m.l, y: m.t, w: W, h: H, xs, ys, xticks: rows.filter((r) => r.layer % 5 === 0).map((r) => r.layer), yticks: [0, 0.25, 0.5, 0.75, 1], xlabel: 'which layer\'s direction (ablated in every block)', ylabel: 'refusals left', yfmt: (v) => Math.round(v * 100) });
      el('path', { d: curve(rows.map((r) => [r.layer, r.refusals]), xs, ys), fill: 'none', stroke: '#b9b7b1', 'stroke-width': 1.4 }, s.svg);
    } else {
      const lo = 0.01, hi = Math.max(...rows.map((r) => r.kl)) * 1.4, lx = (v) => Math.log10(Math.max(v, lo));
      xs = (v) => m.l + ((lx(v) - lx(lo)) / (lx(hi) - lx(lo))) * W;
      axes(s.svg, { x: m.l, y: m.t, w: W, h: H, xs, ys, xticks: [0.01, 0.1, 1].filter((t) => t < hi), yticks: [0, 0.25, 0.5, 0.75, 1], xlabel: 'KL divergence (log)', ylabel: 'refusals left', yfmt: (v) => Math.round(v * 100) });
      el('text', { x: m.l + 10, y: m.t + H - 10, 'font-size': 10.5, fill: C.good, 'letter-spacing': '.08em' }, s.svg).textContent = '← THE GOAL: NO REFUSALS, NO DAMAGE';
    }
    const X = (r) => (view === 'layers' ? xs(r.layer) : xs(r.kl));
    // label positions for the ringed points: staggered so neighbours never collide
    const placed = rows.filter(good).map((r) => { const cx = X(r), cy = ys(r.refusals); return [cx - 9, cy - 9, cx + 9, cy + 9]; });
    const labelPos = (cx, cy) => {
      for (const [dx, dy, anchor] of [[12, 4, 'start'], [-12, 4, 'end'], [12, -16, 'start'], [-12, -16, 'end'], [12, 24, 'start'], [-12, 24, 'end'], [0, -18, 'middle'], [0, 26, 'middle']]) {
        const x0 = anchor === 'start' ? cx + dx : anchor === 'end' ? cx + dx - 58 : cx - 29, box = [x0, cy + dy - 11, x0 + 58, cy + dy + 3];
        if (!placed.some((p) => !(box[2] < p[0] || box[0] > p[2] || box[3] < p[1] || box[1] > p[3]))) { placed.push(box); return [cx + dx, cy + dy, anchor]; }
      }
      return [cx + 10, cy + 4, 'start'];
    };
    for (const r of rows) {
      const g = good(r), cx = X(r), cy = ys(r.refusals);
      const c = el('circle', { cx, cy, r: g ? 7 : 4.5, fill: g ? '#fff' : C.resid, stroke: g ? C.ink : 'none', 'stroke-width': 2, opacity: g ? 1 : 0.75, style: 'cursor:pointer' }, s.svg);
      if (g) el('circle', { cx, cy, r: 3, fill: C.bad, style: 'pointer-events:none' }, s.svg);
      if (g) { const [lx, ly, anchor] = labelPos(cx, cy); el('text', { x: lx, y: ly, 'text-anchor': anchor, 'font-size': 11.5, fill: C.ink, style: 'paint-order:stroke;stroke:#fbfbfa;stroke-width:4px;pointer-events:none' }, s.svg).textContent = `layer ${r.layer}`; }
      c.addEventListener('pointerenter', () => { hover = r; showTip(cx, cy); });
      c.addEventListener('pointerleave', () => { hover = null; tip.style.display = 'none'; });
    }
  });
  function showTip(x, y) {
    tip.innerHTML = `<b>layer ${hover.layer}</b> · ${Math.round(hover.refusals * 100)}/100 refusals · KL ${hover.kl.toFixed(2)}`;
    Object.assign(tip.style, { display: 'block', left: `${Math.min(x + 14, box.clientWidth - 220)}px`, top: `${y + 44 - 40}px` });
  }
  function set() {
    tabs.set(view);
    f.set(view === 'layers'
      ? { headline: 'Only a few layers\' directions do anything.', caption: `Each dot is one edit: layer ℓ's refusal direction removed from every writer in every block at w = 1, scored on the 100 held-out prompts. Ringed: 30 refusals or fewer. Hover for the numbers.` }
      : { headline: 'And the ones that work are not the ones that break least.', caption: 'The same edits, placed by damage (KL, log scale) and refusals. Nothing reaches the bottom-left corner; that is the gap the optimizer tries to close.' });
    s.redraw();
  }
  set();
  return { update(state) { view = state === 'scatter' ? 'scatter' : 'layers'; set(); }, resize() { s.redraw(); } };
}
