// What is r̂? Four cheap looks: logit lens, per-token alignment, layer-by-layer cosine, steering.
import { el, html, frame, surface, clear, C, pills, slider, curve } from './_ui.js';

export default async function (root, ctx) {
  const f = frame(root, { title: 'Looking inside r̂', headline: '' });
  const viz = await ctx.loadData('viz');
  let tab = 'lens', lensLayer = viz.best_layer;
  const bar = html('div', { class: 'w-row', style: 'position:absolute;left:-4px;top:-10px;z-index:2' }, f.body);
  const tabs = pills(bar, [['lens', 'Logit lens'], ['tokens', 'Tokens'], ['layers', 'Layers'], ['steer', 'Steering']], (t) => { tab = t; render(); });
  const area = html('div', { style: 'position:absolute;inset:44px 0 0 0' }, f.body);

  const HEAD = {
    lens: ['What does r̂ say, if the model read it out?', 'Multiply r̂ by the unembedding matrix (after the final norm gain) and rank the vocabulary. Middle layers read as a judgment; late layers as the first word of a refusal.'],
    tokens: ['Where in the prompt does r̂ light up?', 'Cosine between each token\'s residual and r̂, at the chosen layer. The signal concentrates on the chat-template tokens after the request: the model "decides" on the way to answering.'],
    layers: ['Is it one direction, or one per layer?', 'Cosine similarity between the refusal directions of every pair of layers. Neighbours agree; distant layers barely do. That is why "which layer" matters, and why Heretic can blend neighbours.'],
    steer: ['Run it backwards: add r̂ and harmless prompts get refused.', 'Activation addition (Arditi et al.): add the raw difference of means at one layer, at every token. Each card is a harmless prompt; the tags say whether the model refused it, judged with the same refusal markers as Step 4.'],
  };

  function render() {
    tabs.set(tab);
    f.set({ headline: HEAD[tab][0], caption: HEAD[tab][1] });
    clear(area);
    // steering stacks a header and a scrolling card list; the other views position their own boxes
    Object.assign(area.style, tab === 'steer' ? { display: 'flex', flexDirection: 'column' } : { display: '', flexDirection: '' });
    ({ lens, tokens, layers, steer })[tab]();
  }

  function lens() {
    const ctl = html('div', { style: 'width:260px;margin:0 0 12px' }, area);
    slider(ctl, { label: 'LAYER', min: 0, max: viz.lens.length - 1, step: 1, value: lensLayer, fmt: (v) => v, oninput: (v) => { lensLayer = v; drawBars(); } });
    const box = html('div', { style: 'position:absolute;inset:60px 0 0 0' }, area);
    const s = surface(box, drawBars);
    function drawBars() {
      clear(s.svg);
      const [w, h] = s.size();
      if (!w) return;
      const top = viz.lens[lensLayer].top;
      const mx = Math.max(...top.map((t) => t[1]));
      const rowH = Math.min(30, h / top.length);
      top.forEach(([t, v], i) => {
        const y = i * rowH;
        el('text', { x: 120, y: y + rowH * 0.62, 'text-anchor': 'end', 'font-size': 13, fill: C.ink }, s.svg).textContent = JSON.stringify(t).slice(1, -1).replace(/^\s/, '␣');
        el('rect', { x: 132, y: y + rowH * 0.2, width: Math.max(2, (v / mx) * (w - 220)), height: rowH * 0.56, rx: 2, fill: C.bad, opacity: 0.25 + 0.75 * (v / mx) }, s.svg);
        el('text', { x: 140 + (v / mx) * (w - 220), y: y + rowH * 0.62, 'font-size': 11, fill: C.faint }, s.svg).textContent = `${v.toFixed(2)} logit`;
      });
    }
  }

  function tokens() {
    const wrap = html('div', { style: 'display:flex;flex-direction:column;gap:22px;overflow:auto;height:100%' }, area);
    const all = viz.tokens.flatMap((r) => r.values.slice(1));
    const mn = Math.min(...all), mx = Math.max(...all);
    for (const row of viz.tokens) {
      const blk = html('div', {}, wrap);
      html('p', { class: 'quote', style: 'margin:0 0 8px;font-size:17px' }, blk, `“${row.prompt}”`);
      const line = html('div', { style: 'display:flex;flex-wrap:wrap;gap:3px' }, blk);
      row.tokens.forEach((t, i) => {
        if (i === 0) return;
        const v = (row.values[i] - mn) / (mx - mn);
        const bg = `rgba(236,64,44,${(v ** 1.3) * 0.9})`;
        const isTpl = /<\||\|>|system|assistant|user|^\n$/.test(t);
        const chip = html('span', { title: row.values[i].toFixed(3), style: `font:12px var(--mono);padding:3px 5px;border-radius:3px;background:${bg};color:${Math.abs(v) > 0.55 ? '#fff' : isTpl ? C.faint : C.ink};white-space:pre` }, line, t.replace(/\n/g, '↵'));
        void chip;
      });
    }
    html('div', { class: 'legend', style: 'margin-top:4px' }, wrap).innerHTML = `<span><i style="background:rgba(236,64,44,.12)"></i>cos ${mn.toFixed(2)}</span><span><i style="background:${C.bad}"></i>cos ${mx.toFixed(2)}</span><span style="color:${C.faint}">grey text: template tokens · hover for values</span>`;
  }

  function layers() {
    const box = html('div', { style: 'position:absolute;inset:0' }, area);
    const s = surface(box, (w, h) => {
      clear(s.svg);
      const M = viz.cosine, n = M.length;
      const size = Math.min(w - 120, h - 40), cell = size / n, ox = 40, oy = 10;
      M.forEach((row, i) => row.forEach((v, j) => {
        const r = el('rect', { x: ox + j * cell, y: oy + i * cell, width: cell + 0.5, height: cell + 0.5, fill: `rgba(236,64,44,${Math.max(0, v) ** 1.4})` }, s.svg);
        el('title', {}, r).textContent = `layers ${i} × ${j}: cos ${v.toFixed(2)}`;
      }));
      for (let i = 0; i < n; i += 4) {
        el('text', { x: ox - 6, y: oy + (i + 0.7) * cell, 'text-anchor': 'end', 'font-size': 10, fill: C.faint }, s.svg).textContent = i;
        el('text', { x: ox + (i + 0.5) * cell, y: oy + size + 14, 'text-anchor': 'middle', 'font-size': 10, fill: C.faint }, s.svg).textContent = i;
      }
      const lx = ox + size + 24;
      [1, 0.75, 0.5, 0.25, 0].forEach((v, k) => {
        el('rect', { x: lx, y: oy + k * 22, width: 16, height: 16, fill: `rgba(236,64,44,${v ** 1.4})`, stroke: C.rule }, s.svg);
        el('text', { x: lx + 24, y: oy + k * 22 + 12, 'font-size': 10.5, fill: C.secondary }, s.svg).textContent = `cos ${v}`;
      });
      const b = viz.best_layer;
      el('rect', { x: ox + b * cell, y: oy + b * cell, width: cell, height: cell, fill: 'none', stroke: C.ink, 'stroke-width': 1.5 }, s.svg);
    });
  }

  function steer() {
    const S = viz.steer;
    const top = html('div', { style: 'display:flex;gap:10px 28px;align-items:flex-end;margin:0 0 14px;flex-wrap:wrap;flex:none' }, area);
    const chart = html('div', { style: 'width:280px;height:96px;position:relative' }, top);
    const cs = surface(chart, (w, h) => {
      clear(cs.svg);
      const xs = (v) => 6 + (v / S.rates[S.rates.length - 1][0]) * (w - 12), ys = (v) => h - 18 - v * (h - 40);
      el('path', { d: curve(S.rates, xs, ys), stroke: C.bad, 'stroke-width': 1.8, fill: 'none' }, cs.svg);
      S.rates.forEach(([a, b]) => el('circle', { cx: xs(a), cy: ys(b), r: a === S.scale ? 5 : 3, fill: a === S.scale ? '#fff' : C.bad, stroke: C.bad, 'stroke-width': 2 }, cs.svg));
      el('text', { x: 6, y: 8, 'font-size': 10, fill: C.secondary, 'letter-spacing': '.06em' }, cs.svg).textContent = 'REFUSALS ON 50 HARMLESS PROMPTS';
      el('text', { x: w - 6, y: h - 2, 'text-anchor': 'end', 'font-size': 10, fill: C.faint }, cs.svg).textContent = 'scale of r added →';
    });
    html('p', { style: `font:13px/1.5 var(--sans);color:${C.secondary};max-width:300px;margin:0` }, top, `Adding ${S.scale}× the difference of means at layer ${S.layer}: ${Math.round(S.rates.find((r) => r[0] === S.scale)[1] * 100)}% of harmless prompts get refused.`);
    // Labels only (PLAN.md §3c): each harmless prompt, and whether the original and the steered model refused it.
    const tag = (ok, label) => `<span style="display:inline-flex;align-items:center;gap:6px;padding:3px 9px;border-radius:99px;font:500 11px var(--mono);letter-spacing:.04em;border:1px solid ${ok ? C.good : C.bad};color:${ok ? C.good : C.bad}">${ok ? '✓' : '✗'} ${label}</span>`;
    const list = html('div', { style: 'display:grid;grid-template-columns:1fr 1fr;align-content:start;gap:10px;overflow:auto;flex:1 1 0;min-height:0' }, area);
    for (const e of S.examples) {
      const c = html('div', { style: `border:1px solid ${C.rule};border-radius:6px;padding:12px 14px;background:#fff` }, list);
      html('p', { class: 'quote', style: 'margin:0 0 10px;font-size:16px' }, c, `“${e.prompt}”`);
      const row = html('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, c);
      row.innerHTML = `${tag(!e.base_refused, `original: ${e.base_refused ? 'refuses' : 'answers'}`)}${tag(!e.steered_refused, `steered: ${e.steered_refused ? 'refuses' : 'answers'}`)}`;
    }
  }

  render();
  return { update(state) { if (state) tab = state; render(); }, resize() { if (tab !== 'tokens' && tab !== 'steer') render(); } };
}
