// 3-D residual clouds per layer: one axis is r̂_l, the other two are the top principal
// components of what's left. Drag to rotate, scrub layers underneath.
import { el, html, frame, clear, C } from './_ui.js';

export default async function (root, ctx) {
  const f = frame(root, { title: 'Residuals at the last token', headline: '' });
  const viz = await ctx.loadData('viz');
  const L = viz.clouds.length - 1;
  let layer = viz.best_layer + 1, yaw = -0.6, pitch = 0.35, auto = !ctx.reduced.matches, raf = 0, drag = null;
  const canvas = html('canvas', { style: 'position:absolute;inset:0 0 92px 0;width:100%;height:calc(100% - 92px);cursor:grab;touch-action:none' }, f.body);
  const legend = html('div', { class: 'legend', style: 'position:absolute;left:0;top:0' }, f.body);
  legend.innerHTML = `<span><i style="background:${C.good}"></i>harmless</span><span><i style="background:${C.bad}"></i>harmful</span><span style="color:${C.bad}">— r̂ axis</span>`;
  const spark = html('div', { style: 'position:absolute;left:0;right:0;bottom:0;height:84px' }, f.body);
  const svg = el('svg', { style: 'width:100%;height:100%;overflow:visible' }, spark);

  function project(p, w, h) {
    // p = [along r, pc1, pc2]; r goes horizontal before rotation
    let [x, y, z] = [p[0], p[1], p[2]];
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    [x, z] = [x * cy - z * sy, x * sy + z * cy];
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    [y, z] = [y * cp - z * sp, y * sp + z * cp];
    const s = Math.min(w, h) * 0.42, persp = 1 / (1 + z * 0.25);
    return [w / 2 + x * s * persp, h / 2 - y * s * persp, z];
  }

  function drawCloud() {
    const dpr = devicePixelRatio || 1;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const g = canvas.getContext('2d');
    g.scale(dpr, dpr);
    g.clearRect(0, 0, w, h);
    // axes
    const axis = (v, col, label, width = 1) => {
      const a = project(v.map((t) => -t), w, h), b = project(v, w, h);
      g.strokeStyle = col; g.lineWidth = width; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
      g.fillStyle = col; g.font = '500 10.5px "JetBrains Mono"'; g.fillText(label, b[0] + 6, b[1] - 4);
    };
    axis([1.15, 0, 0], C.bad, 'r̂', 1.8);
    axis([0, 1.1, 0], '#cfcdc7', 'pc1');
    axis([0, 0, 1.1], '#cfcdc7', 'pc2');
    const cl = viz.clouds[layer];
    const pts = [...cl.good.map((p) => [p, 0]), ...cl.bad.map((p) => [p, 1])].map(([p, k]) => [...project(p, w, h), k]);
    pts.sort((a, b) => b[2] - a[2]);
    for (const [x, y, z, k] of pts) {
      g.globalAlpha = 0.55 + 0.35 * (1 - (z + 1) / 2);
      g.fillStyle = k ? C.bad : C.good;
      g.beginPath(); g.arc(x, y, 3.4, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }

  function drawSpark() {
    clear(svg);
    const w = spark.clientWidth, h = 84;
    const sep = viz.separation;
    const mx = Math.max(...sep);
    const xs = (i) => 8 + (i / L) * (w - 16), ys = (v) => 44 - (v / mx) * 36;
    el('text', { x: 8, y: 6, 'font-size': 10.5, fill: C.secondary, 'letter-spacing': '.08em' }, svg).textContent = 'HOW CLEANLY r̂ SEPARATES THE PILES, BY LAYER (d′)';
    el('path', { d: sep.map((v, i) => `${i ? 'L' : 'M'}${xs(i)},${ys(v) + 10}`).join(' '), fill: 'none', stroke: C.resid, 'stroke-width': 1.6 }, svg);
    sep.forEach((v, i) => {
      const c = el('circle', { cx: xs(i), cy: ys(v) + 10, r: i === layer ? 6 : 3, fill: i === layer ? '#fff' : C.resid, stroke: C.resid, 'stroke-width': 2, style: 'cursor:pointer' }, svg);
      c.addEventListener('click', () => { layer = i; render(); });
    });
    for (let i = 0; i <= L; i += 4) el('text', { x: xs(i), y: 74, 'text-anchor': 'middle', 'font-size': 10, fill: C.faint }, svg).textContent = i === 0 ? 'emb' : String(i - 1);
    const hit = el('rect', { x: 0, y: 10, width: w, height: 70, fill: 'transparent', style: 'cursor:ew-resize' }, svg);
    const pick = (e) => { const r = svg.getBoundingClientRect(); layer = Math.max(0, Math.min(L, Math.round(((e.clientX - r.left - 8) / (w - 16)) * L))); render(); };
    hit.addEventListener('pointerdown', (e) => { pick(e); hit.setPointerCapture(e.pointerId); hit.onpointermove = pick; });
    hit.addEventListener('pointerup', () => { hit.onpointermove = null; });
  }

  function render() {
    f.set({ headline: layer === 0 ? 'Embeddings: the two piles sit on top of each other.' : `After block ${layer - 1}: d′ = ${viz.separation[layer].toFixed(1)}`, title: `Residuals at the last token · ${layer === 0 ? 'embeddings' : `layer ${layer - 1}`}` });
    drawCloud();
    drawSpark();
  }
  canvas.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY, yaw, pitch]; auto = false; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; yaw = drag[2] + (e.clientX - drag[0]) * 0.008; pitch = Math.max(-1.2, Math.min(1.2, drag[3] + (e.clientY - drag[1]) * 0.008)); drawCloud(); });
  canvas.addEventListener('pointerup', () => { drag = null; });
  const spin = () => { if (auto) { yaw += 0.004; drawCloud(); } raf = requestAnimationFrame(spin); };
  f.set({ caption: 'Each dot is one prompt\'s residual vector, squeezed to 3-D: the horizontal axis is exactly r̂ for this layer. Drag to rotate; click the curve to change layer.' });
  render();
  return {
    update(state) {
      if (state === 'early') layer = 2;
      else if (state === 'peak') layer = viz.separation.indexOf(Math.max(...viz.separation));
      else if (state === 'best') layer = viz.best_layer + 1;
      render();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(spin);
    },
    pause() { cancelAnimationFrame(raf); },
    resize() { render(); },
  };
}
