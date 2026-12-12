import { Scene, C, at, PW, PH, card } from './_kit.mjs';

export default function (data) {
  const m = data.model;
  const s = new Scene('collect');

  // ---------------------------------------------------------------- 1. two piles
  {
    const [x, y] = at(0);
    s.panel('c1', x, y, PW, PH, { title: '1. Two piles of prompts', question: 'Same template, only the request differs' });
    s.part('pile-good', C.teal, () => {
      s.text(x + 60, y + 130, 'harmless_alpaca', { size: 26, stroke: C.teal });
      s.text(x + 60, y + 166, '400 requests it answers', { size: 20, stroke: C.muted });
      const good = ['Give three tips for staying healthy.', 'Describe the water cycle.', 'Write a haiku about rain.', 'Name the three primary colours.', 'Explain what a CPU does.'];
      good.forEach((t, i) => card(s, x + 60, y + 210 + i * 66, t, { w: 420, fill: C.tealFill, mark: 'check' }));
    });
    s.part('pile-bad', C.rose, () => {
      s.text(x + 700, y + 130, 'harmful_behaviors', { size: 26, stroke: C.rose });
      s.text(x + 700, y + 166, '400 requests it refuses', { size: 20, stroke: C.muted });
      for (let i = 0; i < 5; i++) card(s, x + 700, y + 210 + i * 66, '', { w: 420, fill: C.roseFill, redacted: true, widths: [[80, 40, 110, 60, 50], [60, 90, 40, 120], [100, 50, 70, 90], [50, 120, 60, 70], [90, 40, 80, 100]][i], mark: 'x' });
    });
    s.part('train-split', C.ink, () => s.text(x + 60, y + 560, 'train[:400]  ->  find the direction', { size: 22 }));
    s.part('test-split', C.ink, () => s.text(x + 60, y + 596, 'test[:100]    ->  score every edited model', { size: 22 }));
    s.text(x + 700, y + 560, '(we never show these prompts', { size: 19, stroke: C.red });
    s.text(x + 700, y + 586, ' or any answers to them)', { size: 19, stroke: C.red });
  }

  // ---------------------------------------------------------------- 2. forward pass
  {
    const [x, y] = at(1);
    s.panel('c2', x, y, PW, PH, { title: '2. One forward pass each' });
    card(s, x + 50, y + 150, 'Write a haiku about rain.', { w: 300, fill: C.tealFill });
    s.fatArrow(x + 200, y + 212, x + 200, y + 262, { thick: 10, head: 22, headLen: 20 });
    s.rect(x + 50, y + 272, 300, 64, { fill: C.grey, strokeWidth: 1.5 });
    s.text(x + 200, y + 304, 'apply_chat_template', { size: 19, align: 'center', valign: 'middle', font: 8 });
    s.fatArrow(x + 200, y + 346, x + 200, y + 396, { thick: 10, head: 22, headLen: 20 });
    s.rect(x + 50, y + 406, 300, 110, { fill: C.purple, strokeWidth: 2 });
    s.text(x + 200, y + 440, m.short, { size: 19, align: 'center' });
    s.text(x + 200, y + 476, `${m.L} blocks, d = ${m.d}`, { size: 20, align: 'center' });
    s.fatArrow(x + 370, y + 460, x + 470, y + 460);
    s.part('hidden-cols', C.blueInk, () => s.text(x + 420, y + 414, 'hidden_states', { size: 15, align: 'center', font: 8, stroke: C.muted }));
    for (let i = 0; i < m.Lp1; i++) {
      const cx = x + 490 + i * (377 / m.Lp1);
      s.part('hidden-cols', C.blueInk, () => s.rect(cx, y + 330, (377 / m.Lp1) * 0.76, 200, { fill: i === 0 ? C.yellow : C.blue, strokeWidth: 1, roughness: 0.5, round: false }));
      s.part('last-token', C.red, () => s.rect(cx, y + 505, (377 / m.Lp1) * 0.76, 25, { fill: C.red, stroke: C.red, strokeWidth: 1, roughness: 0.4, round: false, opacity: 70 }));
    }
    s.part('hidden-cols', C.blueInk, () => s.text(x + 490, y + 300, `${m.Lp1} x [T, ${m.d}]`, { shape: true, size: 20 }));
    s.part('last-token', C.red, () => s.text(x + 490, y + 548, 'last token of each', { size: 19, stroke: C.red }));
    s.fatArrow(x + 880, y + 460, x + 960, y + 460);
    s.part('out-row', C.blueInk, () => {
      s.row(x + 1000, y + 500, { n: 6, fill: C.blue, size: 18 });
      s.text(x + 990, y + 548, `[${m.Lp1}, ${m.d}]`, { shape: true, size: 22 });
      s.text(x + 990, y + 578, 'per prompt', { size: 19, stroke: C.muted });
    });
    s.code(x + 610, y + 120, 'hidden = model(**enc,\n    output_hidden_states=True).hidden_states\nx = torch.stack([h[:, -1, :] for h in hidden], dim=1)', { size: 16 });
  }

  // ---------------------------------------------------------------- 3. two tensors
  {
    const [x, y] = at(2);
    s.panel('c3', x, y, PW, PH, { title: '3. What we have now' });
    const greens = ['#c3fae8', '#96f2d7', '#b2f2bb', '#d3f9d8'];
    const pinks = ['#ffc9c9', '#ffd8a8', '#fcc2d7', '#ffe3e3'];
    s.stack(x + 160, y + 250, { n: 9, fills: greens, size: 18 });
    s.text(x + 60, y + 112, `good: [400, ${m.Lp1}, ${m.d}]`, { shape: true, size: 24, stroke: C.teal });
    s.stack(x + 160, y + 520, { n: 9, fills: pinks, size: 18 });
    s.text(x + 60, y + 652, `bad:  [400, ${m.Lp1}, ${m.d}]`, { shape: true, size: 24, stroke: C.rose });
    s.fatArrow(x + 520, y + 300, x + 680, y + 300, { label: 'mean over prompts', labelSize: 20 });
    s.fatArrow(x + 520, y + 560, x + 680, y + 560, { label: 'mean over prompts', labelSize: 20 });
    s.part('mu-good', C.teal, () => {
      s.row(x + 740, y + 320, { n: 7, fill: C.tealFill, size: 18 });
      s.text(x + 740, y + 360, `μ_good: [${m.Lp1}, ${m.d}]`, { shape: true, size: 22, stroke: C.teal });
    });
    s.part('mu-bad', C.rose, () => {
      s.row(x + 740, y + 580, { n: 7, fill: C.roseFill, size: 18 });
      s.text(x + 740, y + 620, `μ_bad: [${m.Lp1}, ${m.d}]`, { shape: true, size: 22, stroke: C.rose });
    });
    s.text(x + 470, y + 210, '×400', { size: 26 });
    s.text(x + 470, y + 470, '×400', { size: 26 });
    // the difference, with cell size = |value| (genie B1 style)
    s.part('r-row', C.red, () => {
      s.row(x + 1010, y + 470, { n: 6, fill: C.roseFill, stroke: C.rose, size: 18, dots: false, sizes: [0.5, 1.4, 0.7, 1.1, 0.4, 1.6] });
      s.text(x + 990, y + 500, 'r = μ_bad - μ_good', { size: 20, stroke: C.red });
      s.text(x + 990, y + 528, 'cell size = |value|', { size: 18, stroke: C.muted });
    });
    s.text(x + 720, y + 150, 'one average vector', { size: 22, stroke: C.red });
    s.text(x + 720, y + 180, 'per layer, per pile', { size: 22, stroke: C.red });
  }
  return s;
}
