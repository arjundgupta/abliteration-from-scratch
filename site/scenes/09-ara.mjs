import { Scene, C, at, PW, PH, cloud } from './_kit.mjs';

export default function (data) {
  const m = data.model;
  const s = new Scene('ara');

  // ---------------------------------------------------------------- 2. the loss
  {
    const [x, y] = at(0);
    s.panel('r2', x, y, PW, PH, { title: 'A loss for each matrix', question: 'Keep good, pull bad over, push it away' });
    const cx = x + 330, cy = y + 380;
    s.part('good-cluster', C.teal, () => cloud(s, cx - 150, cy + 60, 30, 130, { fill: C.tealFill, stroke: C.teal, seed: 5 }));
    s.part('old-bad', C.rose, () => cloud(s, cx + 150, cy - 70, 30, 130, { fill: C.roseFill, stroke: C.rose, seed: 9 }));
    s.part('good-cluster', C.teal, () => {
      s.text(x + 28, cy + 100, 'old good', { size: 19, stroke: C.teal });
      s.text(x + 28, cy + 124, 'outputs', { size: 19, stroke: C.teal });
    });
    s.part('old-bad', C.rose, () => s.text(cx + 80, cy - 170, 'old bad outputs', { size: 20, stroke: C.rose }));
    s.part('red-dot', C.red, () => {
      s.arrow([[cx + 150, cy - 70], [cx - 110, cy + 40]], { stroke: C.red, strokeWidth: 4, roughness: 0.7 });
      s.ellipse(cx - 122, cy + 30, 22, 22, { fill: C.red, stroke: C.red, strokeWidth: 2, opacity: 40 });
      // a bad output travelling from where it was to among the good ones, and a little past
      s.ellipse(cx + 139, cy - 81, 22, 22, { fill: C.red, stroke: C.ink, strokeWidth: 2, anim: { type: 'move', dx: -300, dy: 125, dur: 3.2, hold: 0.7, fade: true } });
    });
    s.text(cx - 20, cy + 52, 'bad outputs, after', { size: 20, stroke: C.red });
    s.text(cx - 20, cy + 78, 'the edit: among the good', { size: 20, stroke: C.red });
    s.arrow([[cx - 122, cy + 52], [cx - 160, cy + 90]], { stroke: C.red, strokeWidth: 2, strokeStyle: 'dashed' });
    s.text(cx - 230, cy + 190, 'and a little past it: overshoot (λ)', { size: 19, stroke: C.red });
    s.mathBox(x + 640, y + 140, 550, 290);
    // in two calls, so the L-BFGS line can be a part (the second carries on where the first stopped)
    const ly = s.lines(x + 660, y + 158, [
      'loss = α · mean |new_good - old_good|^{2}',
      '     + β · [ knn(new_bad, old_good)',
      '              - λ · knn(new_bad, old_bad) ]',
      ['', {}],
      ['W + B A, rank 50, rows renormalized', { stroke: C.violet }],
    ], { size: 22, gap: 1.2 });
    s.part('lbfgs', C.violet, () => s.lines(x + 660, ly, [['fit with L-BFGS, 5 x 20 steps', { stroke: C.violet }]], { size: 22, gap: 1.2 }));
    s.text(x + 640, y + 470, 'λ > 0 overcorrects: bad outputs move', { size: 20, stroke: C.red });
    s.text(x + 640, y + 498, 'toward good ones and away', { size: 20, stroke: C.red });
    s.text(x + 640, y + 526, 'from where they were.', { size: 20, stroke: C.red });
  }

  return s;
}
