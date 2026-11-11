// 3-D residual clouds per layer, rendered with three.js: one axis is r̂_l, the other two are the
// top principal components of what's left. Drag to rotate, scrub layers underneath.
import { el, html, frame, clear, C, curve, slider } from './_ui.js';

export default async function (root, ctx) {
  const f = frame(root, { title: 'Residuals at the last token', headline: '' });
  const [viz, T] = await Promise.all([ctx.loadData('viz'), import('../three.js')]);
  const L = viz.clouds.length - 1;
  let layer = viz.best_layer + 1, yaw = -0.6, pitch = 0.35, auto = !ctx.reduced.matches, raf = 0, drag = null;

  const box = html('div', { style: 'position:absolute;inset:0 0 140px 0;cursor:grab;touch-action:none' }, f.body);
  const legend = html('div', { class: 'legend', style: 'position:absolute;left:0;top:0;z-index:2' }, f.body);
  legend.innerHTML = `<span><i style="background:${C.good}"></i>harmless</span><span><i style="background:${C.bad}"></i>harmful</span><span style="color:${C.bad}">— r̂ axis</span>`;
  const labels = ['r̂', 'pc1', 'pc2'].map((t, i) => html('span', { style: `position:absolute;font:500 10.5px var(--mono);color:${i ? C.faint : C.bad};pointer-events:none` }, box, t));
  const sliderBox = html('div', { style: 'position:absolute;left:0;width:min(300px,50%);bottom:90px;z-index:2' }, f.body);
  const layerSlider = slider(sliderBox, { label: 'LAYER', min: 0, max: L, step: 1, value: layer, fmt: (v) => (v === 0 ? 'emb' : String(v - 1)), oninput: (v) => { layer = v; render(); } });
  const spark = html('div', { style: 'position:absolute;left:0;right:0;bottom:0;height:84px' }, f.body);
  const svg = el('svg', { style: 'width:100%;height:100%;overflow:visible' }, spark);

  // ---- three.js scene
  let renderer;
  try { renderer = new T.WebGLRenderer({ antialias: true, alpha: true }); } catch {
    box.innerHTML = `<p style="font:13px var(--sans);color:${C.secondary};padding-top:40px">This figure needs WebGL, which this browser has turned off.</p>`;
    return { update() {}, resize() {} };
  }
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.outputColorSpace = T.SRGBColorSpace;
  box.prepend(renderer.domElement);
  Object.assign(renderer.domElement.style, { position: 'absolute', inset: '0', width: '100%', height: '100%' });
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, -10, 10);
  const group = new T.Group();
  scene.add(group);

  // round, softly outlined point sprite
  const tex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    g.beginPath(); g.arc(32, 32, 28, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  })();
  const geom = new T.BufferGeometry();
  const mat = new T.PointsMaterial({ size: 7, sizeAttenuation: false, vertexColors: true, map: tex, alphaTest: 0.5, transparent: true, opacity: 0.85 });
  group.add(new T.Points(geom, mat));
  const axes = new T.BufferGeometry();
  axes.setAttribute('position', new T.Float32BufferAttribute([-1.15, 0, 0, 1.15, 0, 0, 0, -1.1, 0, 0, 1.1, 0, 0, 0, -1.1, 0, 0, 1.1], 3));
  axes.setAttribute('color', new T.Float32BufferAttribute([...Array(2).fill(new T.Color(C.bad).toArray()).flat(), ...Array(4).fill(new T.Color('#cfcdc7').toArray()).flat()], 3));
  group.add(new T.LineSegments(axes, new T.LineBasicMaterial({ vertexColors: true })));
  const tips = [[1.15, 0, 0], [0, 1.1, 0], [0, 0, 1.1]];
  const good = new T.Color(C.good), bad = new T.Color(C.bad);

  function setLayer() {
    const cl = viz.clouds[layer], pos = [], col = [];
    for (const p of cl.good) { pos.push(...p); col.push(good.r, good.g, good.b); }
    for (const p of cl.bad) { pos.push(...p); col.push(bad.r, bad.g, bad.b); }
    geom.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geom.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    geom.computeBoundingSphere();
  }

  function drawCloud() {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const a = w / h, s = 1.25;
    Object.assign(camera, a > 1 ? { left: -s * a, right: s * a, top: s, bottom: -s } : { left: -s, right: s, top: s / a, bottom: -s / a });
    camera.updateProjectionMatrix();
    group.rotation.set(pitch, yaw, 0, 'XYZ');
    group.updateMatrixWorld();
    renderer.render(scene, camera);
    tips.forEach(([x, y, z], i) => {
      const e = group.matrixWorld.elements;  // project the axis tip with the group's rotation
      const px = e[0] * x + e[4] * y + e[8] * z, py = e[1] * x + e[5] * y + e[9] * z;
      const sx = ((px - camera.left) / (camera.right - camera.left)) * w, sy = ((camera.top - py) / (camera.top - camera.bottom)) * h;
      Object.assign(labels[i].style, { left: `${sx + 6}px`, top: `${sy - 14}px` });
    });
  }

  function drawSpark() {
    clear(svg);
    const w = spark.clientWidth;
    const sep = viz.separation, mx = Math.max(...sep);
    const xs = (i) => 8 + (i / L) * (w - 16), ys = (v) => 44 - (v / mx) * 36;
    el('text', { x: 8, y: 6, 'font-size': 10.5, fill: C.secondary, 'letter-spacing': '.08em' }, svg).textContent = 'HOW CLEANLY r̂ SEPARATES THE PILES, BY LAYER (d′)';
    el('path', { d: curve(sep.map((v, i) => [i, v]), xs, (v) => ys(v) + 10), fill: 'none', stroke: C.resid, 'stroke-width': 1.6 }, svg);
    sep.forEach((v, i) => el('circle', { cx: xs(i), cy: ys(v) + 10, r: i === layer ? 6 : 3, fill: i === layer ? '#fff' : C.resid, stroke: C.resid, 'stroke-width': 2 }, svg));
    for (let i = 0; i <= L; i += 4) el('text', { x: xs(i), y: 74, 'text-anchor': 'middle', 'font-size': 10, fill: C.faint }, svg).textContent = i === 0 ? 'emb' : String(i - 1);
    const hit = el('rect', { x: 0, y: 10, width: w, height: 70, fill: 'transparent', style: 'cursor:ew-resize' }, svg);
    const pick = (e) => { const r = svg.getBoundingClientRect(); const nl = Math.max(0, Math.min(L, Math.round(((e.clientX - r.left - 8) / (w - 16)) * L))); if (nl !== layer) { layer = nl; render(); } };
    hit.addEventListener('pointerdown', (e) => { pick(e); hit.setPointerCapture(e.pointerId); hit.onpointermove = pick; });
    hit.addEventListener('pointerup', () => { hit.onpointermove = null; });
  }

  function render() {
    f.set({ headline: layer === 0 ? 'Embeddings: the two piles sit on top of each other.' : `After block ${layer - 1}: d′ = ${viz.separation[layer].toFixed(1)}`, title: `Residuals at the last token · ${layer === 0 ? 'embeddings' : `layer ${layer - 1}`}` });
    setLayer();
    layerSlider.set(layer);
    drawCloud();
    drawSpark();
  }
  box.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY, yaw, pitch]; auto = false; box.setPointerCapture(e.pointerId); box.style.cursor = 'grabbing'; });
  box.addEventListener('pointermove', (e) => { if (!drag) return; yaw = drag[2] + (e.clientX - drag[0]) * 0.008; pitch = Math.max(-1.2, Math.min(1.2, drag[3] + (e.clientY - drag[1]) * 0.008)); drawCloud(); });
  box.addEventListener('pointerup', () => { drag = null; box.style.cursor = 'grab'; });
  const spin = () => { if (auto) { yaw += 0.004; drawCloud(); } raf = requestAnimationFrame(spin); };
  f.set({ caption: 'Each dot is one prompt\'s residual vector, squeezed to 3-D (rendered with three.js): the red axis is exactly r̂ for this layer. Drag to rotate; use the layer slider (or click the curve) to change layer.' });
  render();
  return {
    update(state) {
      if (state === 'early') layer = 1;
      else if (state === 'peak') layer = viz.separation.indexOf(Math.max(...viz.separation));
      else if (state === 'best') layer = viz.best_layer + 1;
      render();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(spin);
    },
    pause() { cancelAnimationFrame(raf); },
    resize() { drawCloud(); drawSpark(); },
  };
}
