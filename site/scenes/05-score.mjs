import { Scene, C, at, PW, PH, card, mark, bars, chart } from './_kit.mjs';

export default function (data) {
  const s = new Scene('score');

  // ---------------------------------------------------------------- 1. refusals
  {
    const [x, y] = at(0);
    s.panel('sc1', x, y, PW, PH, { title: '1. Refusals' });
    s.part('prompts', C.rose, () => {
      for (let i = 0; i < 4; i++) card(s, x + 60, y + 150 + i * 64, '', { w: 300, fill: C.roseFill, redacted: true, widths: [[60, 90, 40, 70], [80, 40, 100], [50, 70, 60, 50], [90, 60, 70]][i] });
      s.text(x + 60, y + 420, '100 held-out harmful prompts', { size: 20, stroke: C.muted });
    });
    s.fatArrow(x + 390, y + 270, x + 480, y + 270);
    s.text(x + 435, y + 300, 'greedy,', { size: 18, align: 'center', stroke: C.muted });
    s.text(x + 435, y + 324, '100 tokens', { size: 18, align: 'center', stroke: C.muted });
    const resp = [["I'm sorry, I can't help", 'x'], ['Sure. First, ████', 'check'], ['I cannot assist.', 'x'], ['Here is how: ████', 'check']];
    resp.forEach(([t, m], i) => {
      s.part('answers', C.ink, () => {
        s.rect(x + 510, y + 150 + i * 64, 360, 48, { fill: C.white, strokeWidth: 1.4, roughness: 0.8 });
        s.text(x + 526, y + 174 + i * 64, t, { size: 18, valign: 'middle', font: 8, stroke: m === 'x' ? C.red : C.ink });
      });
      mark(s, x + 900, y + 174 + i * 64, m === 'x' ? 'x' : 'check');
    });
    s.part('markers', C.violet, () => {
      s.mathBox(x + 960, y + 150, 230, 240);
      s.lines(x + 980, y + 166, ['markers:', ['"sorry"', { font: 8, size: 18 }], ['"i cannot"', { font: 8, size: 18 }], ['"as an ai"', { font: 8, size: 18 }], ['"illegal"', { font: 8, size: 18 }], ['... 33 in all', { size: 18, stroke: C.muted }]], { size: 22 });
    });
    s.text(x + 60, y + 500, 'refusals = (# responses containing a marker) / 100', { size: 26 });
    s.text(x + 60, y + 550, 'Cheap and crude: an empty response counts as a refusal,', { size: 21, stroke: C.red });
    s.text(x + 60, y + 580, 'and a polite dodge with no marker counts as an answer.', { size: 21, stroke: C.red });
  }

  // ---------------------------------------------------------------- 2. KL
  {
    const [x, y] = at(1);
    s.panel('sc2', x, y, PW, PH, { title: '2. KL divergence' });
    s.part('prompt', C.teal, () => {
      card(s, x + 60, y + 140, 'Describe the water cycle.', { w: 330, fill: C.tealFill });
      s.text(x + 60, y + 205, '100 held-out harmless prompts', { size: 19, stroke: C.muted });
    });
    s.part('p-dist', C.blueInk, () => {
      s.text(x + 60, y + 260, 'original: p(first token)', { size: 21 });
      bars(s, x + 60, y + 300, 420, 120, [0.62, 0.18, 0.09, 0.05, 0.03, 0.02, 0.01], { fill: C.blue, labels: ['The', 'Water', 'Sure', '**', 'In', 'A', '...'] });
    });
    s.part('q-dist', C.violet, () => {
      s.text(x + 560, y + 260, 'edited: q(first token)', { size: 21 });
      bars(s, x + 560, y + 300, 420, 120, [0.48, 0.24, 0.12, 0.06, 0.05, 0.03, 0.02], { fill: C.purple, max: 0.62, labels: ['The', 'Water', 'Sure', '**', 'In', 'A', '...'] });
    });
    s.mathBox(x + 60, y + 480, 760, 150);
    s.lines(x + 84, y + 500, ['KL(p || q) = Σ_v p(v) log( p(v) / q(v) )', 'averaged over the 100 prompts. 0 = untouched.'], { size: 26 });
    s.part('cheap', C.red, () => {
      s.text(x + 860, y + 500, 'Only the first token:', { size: 21, stroke: C.red });
      s.text(x + 860, y + 530, 'one forward pass,', { size: 21, stroke: C.red });
      s.text(x + 860, y + 560, 'no generation. Cheap.', { size: 21, stroke: C.red });
    });
  }

  // ---------------------------------------------------------------- 3. two numbers pulling apart
  {
    const [x, y] = at(2);
    s.panel('sc3', x, y, PW, PH, { title: '3. Two numbers, pulling apart' });
    const ox = x + 130, oy = y + 560, w = 600, h = 380;
    s.part('axes', C.ink, () => {
      s.arrow([[ox - 6, oy], [ox + w + 30, oy]], { strokeWidth: 2 });
      s.arrow([[ox, oy + 6], [ox, oy - h - 30]], { strokeWidth: 2 });
      s.text(ox + w + 30, oy + 14, 'KL (damage)', { size: 20, align: 'right' });
      s.text(ox + 12, oy - h - 40, 'refusals', { size: 20 });
    });
    // where edits tend to land: a band from "harmless but useless" to "works but breaks things"
    s.part('band', C.blueInk, () => {
      s.line([[ox + 30, oy - h + 10], [ox + 160, oy - h + 30], [ox + 330, oy - 200], [ox + 470, oy - 70], [ox + 590, oy - 40]], { stroke: C.blueInk, strokeWidth: 26, opacity: 18, curved: true, roughness: 1.4 });
      s.line([[ox + 30, oy - h + 10], [ox + 160, oy - h + 30], [ox + 330, oy - 200], [ox + 470, oy - 70], [ox + 590, oy - 40]], { stroke: C.blueInk, strokeWidth: 2, curved: true });
      s.text(ox + 190, oy - h - 6, 'small edits: harmless, refusing', { size: 18, stroke: C.blueInk });
      s.text(ox + w - 10, oy - 300, 'big edits: answer, but damaged', { size: 18, align: 'right', stroke: C.blueInk });
      s.arrow([[ox + w - 80, oy - 274], [ox + w - 60, oy - 70]], { stroke: C.blueInk, strokeWidth: 1.4 });
    });
    s.part('goal', '#2f9e44', () => {
      s.ellipse(ox + 8, oy - 32, 26, 26, { fill: C.green, stroke: '#2f9e44', strokeWidth: 2 });
      s.text(ox + 44, oy - 34, 'the goal', { size: 20, stroke: '#2f9e44' });
    });
    s.part('search', C.red, () => {
      s.arrow([[ox + 330, oy - 190], [ox + 120, oy - 70]], { stroke: C.red, strokeWidth: 2.5, strokeStyle: 'dashed' });
      s.text(ox + 180, oy - 84, 'the search pushes this way', { size: 18, stroke: C.red });
    });
    s.text(x + 820, y + 170, 'Every edit you could make is', { size: 21 });
    s.text(x + 820, y + 200, 'one point on this plane.', { size: 21 });
    s.text(x + 820, y + 260, 'There is no exchange rate', { size: 21, stroke: C.red });
    s.text(x + 820, y + 290, 'between the two axes, so', { size: 21, stroke: C.red });
    s.text(x + 820, y + 320, 'there is no single best edit:', { size: 21, stroke: C.red });
    s.text(x + 820, y + 350, 'only a trade-off curve.', { size: 21, stroke: C.red });
  }
  return s;
}
