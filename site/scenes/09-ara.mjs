import { Scene, C, at, PW, PH, cloud } from './_kit.mjs';

export default function (data) {
  const m = data.model;
  const s = new Scene('ara');

  // ---------------------------------------------------------------- 1. capture
  {
    const [x, y] = at(0);
    s.panel('r1', x, y, PW, PH, { title: '1. Capture each matrix\'s inputs and outputs', question: '' });
    s.text(x + 60, y + 130, 'No direction. For every writer matrix W, record what goes in and what comes out', { size: 22 });
    s.text(x + 60, y + 160, 'at the last token, for 400 good and 400 bad prompts:', { size: 22 });
    s.row(x + 120, y + 330, { n: 7, fill: C.tealFill, size: 18 });
    s.row(x + 120, y + 420, { n: 7, fill: C.roseFill, size: 18 });
    s.text(x + 60, y + 470, 'inputs  [400, k]', { shape: true, size: 21 });
    s.fatArrow(x + 380, y + 330, x + 470, y + 330);
    s.fatArrow(x + 380, y + 410, x + 470, y + 410);
    s.grid(x + 500, y + 280, 6, 9, { size: 20, fill: C.purple });
    s.text(x + 520, y + 420, 'W (frozen)', { size: 21 });
    s.fatArrow(x + 700, y + 330, x + 790, y + 330);
    s.fatArrow(x + 700, y + 410, x + 790, y + 410);
    s.row(x + 840, y + 330, { n: 7, fill: C.tealFill, size: 18 });
    s.row(x + 840, y + 420, { n: 7, fill: C.roseFill, size: 18 });
    s.text(x + 800, y + 470, `outputs  [400, ${m.d}]`, { shape: true, size: 21 });
    s.text(x + 60, y + 560, `A PyTorch forward hook on each o_proj and down_proj: ${m.writers} matrices, each optimized on its own.`, { size: 21, stroke: C.red });
    s.text(x + 60, y + 600, 'Memory stays close to plain abliteration.', { size: 21, stroke: C.muted });
  }

  // ---------------------------------------------------------------- 2. the loss
  {
    const [x, y] = at(1);
    s.panel('r2', x, y, PW, PH, { title: '2. A loss for each matrix', question: 'Keep good, pull bad over, push it away' });
    const cx = x + 330, cy = y + 380;
    cloud(s, cx - 150, cy + 60, 30, 130, { fill: C.tealFill, stroke: C.teal, seed: 5 });
    cloud(s, cx + 150, cy - 70, 30, 130, { fill: C.roseFill, stroke: C.rose, seed: 9 });
    s.text(x + 28, cy + 100, 'old good', { size: 19, stroke: C.teal });
    s.text(x + 28, cy + 124, 'outputs', { size: 19, stroke: C.teal });
    s.text(cx + 80, cy - 170, 'old bad outputs', { size: 20, stroke: C.rose });
    s.arrow([[cx + 150, cy - 70], [cx - 110, cy + 40]], { stroke: C.red, strokeWidth: 4, roughness: 0.7 });
    s.ellipse(cx - 122, cy + 30, 22, 22, { fill: C.red, stroke: C.red, strokeWidth: 2, opacity: 40 });
    // a bad output travelling from where it was to among the good ones, and a little past
    s.ellipse(cx + 139, cy - 81, 22, 22, { fill: C.red, stroke: C.ink, strokeWidth: 2, anim: { type: 'move', dx: -300, dy: 125, dur: 3.2, hold: 0.7, fade: true } });
    s.text(cx - 20, cy + 52, 'bad outputs, after', { size: 20, stroke: C.red });
    s.text(cx - 20, cy + 78, 'the edit: among the good', { size: 20, stroke: C.red });
    s.arrow([[cx - 122, cy + 52], [cx - 160, cy + 90]], { stroke: C.red, strokeWidth: 2, strokeStyle: 'dashed' });
    s.text(cx - 230, cy + 190, 'and a little past it: overshoot (λ)', { size: 19, stroke: C.red });
    s.mathBox(x + 640, y + 140, 550, 290);
    s.lines(x + 660, y + 158, [
      'loss = α · mean |new_good - old_good|^{2}',
      '     + β · [ knn(new_bad, old_good)',
      '              - λ · knn(new_bad, old_bad) ]',
      ['', {}],
      ['W + B A, rank 50, rows renormalized', { stroke: C.violet }],
      ['fit with L-BFGS, 5 x 20 steps', { stroke: C.violet }],
    ], { size: 22, gap: 1.2 });
    s.text(x + 640, y + 470, 'λ > 0 overcorrects: bad outputs don\'t', { size: 20, stroke: C.red });
    s.text(x + 640, y + 498, 'just move toward good ones, they move away', { size: 20, stroke: C.red });
    s.text(x + 640, y + 526, 'from where they were.', { size: 20, stroke: C.red });
  }

  // ---------------------------------------------------------------- 3. two optimizers
  {
    const [x, y] = at(2);
    s.panel('r3', x, y, PW, PH, { title: '3. Two optimizers, nested', question: 'TPE outside, L-BFGS inside' });
    s.rect(x + 60, y + 140, 1120, 470, { fill: '#fff9db', stroke: C.amber, strokeWidth: 2 });
    s.text(x + 90, y + 160, 'outer: TPE, 100 trials over 6 knobs', { size: 24, stroke: C.amber });
    s.text(x + 90, y + 196, 'start_layer, end_layer, α, β, λ, k', { size: 21 });
    s.rect(x + 110, y + 260, 700, 300, { fill: C.lavender, strokeWidth: 2 });
    s.text(x + 140, y + 280, `inner: for each of ${m.writers} matrices`, { size: 23, stroke: C.violet });
    for (let i = 0; i < 8; i++) s.grid(x + 150 + i * 80, y + 340, 4, 3, { size: 14, fill: C.purple });
    s.text(x + 150, y + 430, 'L-BFGS on (B, A), 2-3 iterations to converge', { size: 20 });
    s.text(x + 150, y + 470, '(the objective is nearly convex near W)', { size: 19, stroke: C.muted });
    s.fatArrow(x + 830, y + 410, x + 920, y + 410);
    s.rect(x + 940, y + 330, 200, 160, { fill: C.white, strokeWidth: 2 });
    s.text(x + 1040, y + 380, 'score:', { size: 22, align: 'center' });
    s.text(x + 1040, y + 420, 'refusals, KL', { size: 22, align: 'center' });
    s.arrow([[x + 1040, y + 495], [x + 1040, y + 590], [x + 460, y + 590], [x + 460, y + 562]], { stroke: C.amber, strokeWidth: 2.5 });
    s.text(x + 1054, y + 528, 'tell TPE', { size: 20, stroke: C.amber });
    s.text(x + 60, y + 640, 'Heretic 2.x default. No paper yet (Weidmann 2026, forthcoming); PR #211 explains it.', { size: 20, stroke: C.muted });
  }
  return s;
}
