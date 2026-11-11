import { Scene, C, at, PW, PH } from './_kit.mjs';

const gauss = (x, m, s) => Math.exp(-0.5 * ((x - m) / s) ** 2);

export default function (data) {
  const m = data.model;
  const s = new Scene('tpe');

  // ---------------------------------------------------------------- 1. black box
  {
    const [x, y] = at(0);
    s.panel('t1', x, y, PW, PH, { title: '1. An expensive black box', question: `No gradients, ${m.trial_s} seconds per question` });
    const knobs = ['scope = global', 'index = 16.4', 'attn.max = 1.21', 'attn.peak = 19.0', '... 6 more'];
    knobs.forEach((k, i) => { s.rect(x + 60, y + 160 + i * 58, 250, 44, { fill: C.yellow, strokeWidth: 1.3, roughness: 0.7 }); s.text(x + 76, y + 182 + i * 58, k, { size: 18, valign: 'middle', font: 8 }); });
    s.text(x + 60, y + 470, 'x: one point in 10-D', { size: 21 });
    s.fatArrow(x + 330, y + 300, x + 420, y + 300);
    s.rect(x + 440, y + 190, 330, 230, { fill: '#343a40', stroke: C.ink, strokeWidth: 2.5 });
    s.text(x + 605, y + 250, 'edit the weights', { size: 22, align: 'center', stroke: C.white });
    s.text(x + 605, y + 290, 'generate 100 x 100', { size: 22, align: 'center', stroke: C.white });
    s.text(x + 605, y + 330, 'score', { size: 22, align: 'center', stroke: C.white });
    s.text(x + 605, y + 375, `~${m.trial_s} s`, { size: 26, align: 'center', stroke: C.yellow });
    s.fatArrow(x + 790, y + 300, x + 880, y + 300);
    s.rect(x + 900, y + 230, 260, 130, { fill: C.white, strokeWidth: 2 });
    s.text(x + 920, y + 252, 'refusals = 0.07', { size: 22, stroke: C.rose });
    s.text(x + 920, y + 300, 'KL = 0.041', { size: 22, stroke: C.blueInk });
    s.lines(x + 380, y + 530, [
      ['no gradient: generation and keyword matching aren\'t differentiable', { stroke: C.red }],
      ['refusals move in steps of 1/100; two numbers, not one', { stroke: C.red }],
      'so: let every finished trial choose the next (Bayesian optimization)',
    ], { size: 21 });
  }

  // ---------------------------------------------------------------- 2. split
  {
    const [x, y] = at(1);
    s.panel('t2', x, y, PW, PH, { title: '2. Split the history', question: 'Which trials were good?' });
    const ys = [0.81, 0.12, 0.55, 0.92, 0.33, 0.07, 0.66, 0.41, 0.98, 0.21, 0.74, 0.15, 0.5, 0.88, 0.29, 0.62, 0.05, 0.37, 0.95, 0.58];
    const xs = [0.1, 0.62, 0.3, 0.05, 0.48, 0.71, 0.2, 0.42, 0.93, 0.55, 0.15, 0.66, 0.35, 0.85, 0.52, 0.25, 0.68, 0.45, 0.98, 0.78];
    const sorted = ys.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
    const nGood = 2;
    const good = new Set(sorted.slice(0, nGood).map((p) => p[1]));
    // left: the history as a row of cells, sorted by score; cell size = score (B1 style), split by the γ line
    s.text(x + 60, y + 130, 'trials, sorted by score (lower is better)', { size: 20, stroke: C.muted });
    s.text(x + 60, y + 158, 'cell size = score', { size: 18, stroke: C.muted });
    const cy0 = y + 330;
    sorted.forEach(([v, i], k) => {
      const sz = 10 + v * 24, cx = x + 74 + k * 28;
      s.rect(cx - sz / 2, cy0 - sz / 2, sz, sz, { fill: good.has(i) ? C.green : C.grey, stroke: good.has(i) ? '#2f9e44' : C.ink, strokeWidth: 1.2, roughness: 0.6, angle: -0.42 });
    });
    const gx = x + 74 + nGood * 28 - 14;
    s.line([[gx, y + 230], [gx, y + 430]], { stroke: C.red, strokeWidth: 3, strokeStyle: 'dashed' });
    s.text(gx + 8, y + 214, 'γ = 10%: the split', { size: 22, stroke: C.red });
    s.bracket(x + 60, gx - 4, y + 400, '', { h: -10 });
    s.text(x + 56, y + 440, 'good', { size: 20, stroke: '#2f9e44' });
    s.text(gx + 16, y + 440, 'bad (everything else)', { size: 20, stroke: C.muted });
    s.text(x + 60, y + 500, '×n trials: the split moves as the history grows', { size: 19, stroke: C.muted });
    // right: where they are in x
    const ax = x + 660, ay = y + 400, aw = 520;
    s.arrow([[ax, ay], [ax + aw, ay]], { strokeWidth: 2 });
    s.text(ax + aw, ay + 14, 'x (one knob)', { size: 19, align: 'right' });
    xs.forEach((v, i) => {
      const g = good.has(i);
      s.ellipse(ax + v * (aw - 20) - 9, ay - 30 - (g ? 0 : 0) - 9, 18, 18, { fill: g ? C.green : C.grey, stroke: g ? '#2f9e44' : C.muted, strokeWidth: 1.4 });
    });
    s.text(ax, y + 470, 'Forget the scores now. Only ask:', { size: 21 });
    s.text(ax, y + 500, 'where do good trials sit, and where', { size: 21 });
    s.text(ax, y + 530, 'do bad ones sit?', { size: 21 });
    s.text(ax, y + 590, 'l(x) = density of the good ones', { size: 22, stroke: '#2f9e44' });
    s.text(ax, y + 622, 'g(x) = density of the bad ones', { size: 22, stroke: C.muted });
  }

  // ---------------------------------------------------------------- 3. why the ratio
  {
    const [x, y] = at(2);
    s.panel('t3', x, y, PW, 540, { title: '3. Why l(x) / g(x)?', question: 'Expected improvement, rewritten' });
    s.mathBox(x + 60, y + 120, 1120, 330);
    s.lines(x + 90, y + 140, [
      'EI(x) = ∫ over y < y*  of  (y* - y) p(y | x) dy',
      ['Bayes:  p(y | x) = p(x | y) p(y) / p(x)', {}],
      ['TPE models p(x | y) instead:  l(x) if y < y*,  g(x) otherwise,  with p(y < y*) = γ', { size: 22 }],
      'p(x) = γ l(x) + (1 - γ) g(x)',
      ['so  EI(x)  is proportional to  ( γ + (1 - γ) g(x) / l(x) )^{-1}', { stroke: C.red }],
      ['bigger l(x)/g(x)  =  bigger expected improvement', { stroke: C.red, size: 28 }],
    ], { size: 25, gap: 1.35 });
    s.text(x + 60, y + 490, 'Bergstra, Bardenet, Bengio & Kegl (2011). The quantile y* never appears again: only the split does.', { size: 20, stroke: C.muted });
  }

  // ---------------------------------------------------------------- 4. Parzen estimators
  {
    const [x, y] = at(3);
    s.panel('t4', x, y, PW, PH, { title: '4. Parzen estimators', question: 'One bump per trial, plus a prior' });
    const ax = x + 80, ay = y + 520, aw = 700, ah = 300;
    s.arrow([[ax - 6, ay], [ax + aw + 20, ay]], { strokeWidth: 2 });
    s.text(ax + aw + 20, ay + 40, 'x in [0, 1]', { size: 19, align: 'right' });
    const goodPts = [0.62, 0.68, 0.7], badPts = [0.1, 0.05, 0.3, 0.48, 0.2, 0.42, 0.93, 0.55, 0.15, 0.35, 0.85, 0.25, 0.45, 0.78];
    const sg = 0.07;
    const N = 80, X = (u) => ax + u * aw;
    const lCurve = [], gCurve = [];
    for (let k = 0; k <= N; k++) {
      const u = k / N;
      const l = (goodPts.reduce((a, m) => a + gauss(u, m, sg), 0) + 0.3) / (goodPts.length + 1);
      const g = (badPts.reduce((a, m) => a + gauss(u, m, sg), 0) + 0.3) / (badPts.length + 1);
      lCurve.push([X(u), ay - l * ah * 0.9]);
      gCurve.push([X(u), ay - g * ah * 1.6]);
    }
    for (const m of goodPts) {
      const pts = [];
      for (let k = -12; k <= 12; k++) { const u = m + (k / 12) * 3 * sg; pts.push([X(u), ay - gauss(u, m, sg) * 80]); }
      s.line(pts, { stroke: '#2f9e44', strokeWidth: 1.4, opacity: 70 });
      s.ellipse(X(m) - 7, ay - 7, 14, 14, { fill: C.green, stroke: '#2f9e44', strokeWidth: 1.3 });
    }
    for (const m of badPts) s.ellipse(X(m) - 6, ay + 14, 12, 12, { fill: C.grey, stroke: C.muted, strokeWidth: 1.2 });
    s.line(gCurve, { stroke: C.muted, strokeWidth: 3, curved: true });
    s.line(lCurve, { stroke: '#2f9e44', strokeWidth: 3.5, curved: true });
    s.text(X(0.72) + 10, ay - ah * 0.86, 'l(x)', { size: 26, stroke: '#2f9e44' });
    s.text(X(0.2), ay - 150, 'g(x)', { size: 26, stroke: C.muted });
    s.mathBox(x + 800, y + 140, 410, 290);
    s.lines(x + 816, y + 158, [
      'l(x) = 1/(n+1) [ Σ_i N(x; x_i, σ)', '        + N(x; 0.5, 1) ]',
      ['σ = 0.2 n^{-1/(d+4)}', { stroke: C.red }],
      ['truncated to [0, 1]', { size: 21 }],
      ['σ at least 1 / min(100, n + 2)', { size: 21 }],
    ], { size: 21, gap: 1.25 });
    s.text(x + 830, y + 470, 'Knobs are rescaled to [0, 1]', { size: 20 });
    s.text(x + 830, y + 500, 'first. The wide "prior" bump', { size: 20 });
    s.text(x + 830, y + 530, 'keeps l(x) > 0 everywhere, so', { size: 20 });
    s.text(x + 830, y + 560, 'the search never fully stops', { size: 20 });
    s.text(x + 830, y + 590, 'exploring.', { size: 20 });
  }

  // ---------------------------------------------------------------- 5. two objectives
  {
    const [x, y] = at(4);
    s.panel('t5', x, y, PW, PH, { title: '5. Two objectives', question: 'Who counts as “good” now?' });
    const ox = x + 100, oy = y + 560, w = 560, h = 380;
    s.arrow([[ox - 6, oy], [ox + w + 20, oy]], { strokeWidth: 2 });
    s.arrow([[ox, oy + 6], [ox, oy - h - 20]], { strokeWidth: 2 });
    s.text(ox + w + 20, oy + 14, 'KL', { size: 21, align: 'right' });
    s.text(ox + 10, oy - h - 40, 'refusals', { size: 21 });
    const P = (a, b) => [ox + a * w, oy - b * h];
    const f1 = [[0.06, 0.9], [0.14, 0.42], [0.3, 0.2], [0.55, 0.08], [0.9, 0.03]];
    const f2 = [[0.12, 0.95], [0.25, 0.55], [0.42, 0.33], [0.7, 0.18]];
    const rest = [[0.3, 0.8], [0.5, 0.6], [0.65, 0.45], [0.8, 0.7], [0.45, 0.9], [0.9, 0.4], [0.75, 0.88]];
    const stairs = (pts, col) => { const q = []; pts.forEach((p, i) => { const [a, b] = P(...p); if (i) q.push([a, q[q.length - 1][1]]); q.push([a, b]); }); s.line(q, { stroke: col, strokeWidth: 2.5 }); };
    // hypervolume of front 1
    const ref = [0.98, 0.98];
    // exactly the region front 1 dominates, up to the reference point: one polygon along the staircase
    const hv = [P(f1[0][0], ref[1])];
    f1.forEach(([a, b], i) => { if (i) hv.push(P(a, f1[i - 1][1])); hv.push(P(a, b)); });
    hv.push(P(ref[0], f1[f1.length - 1][1]), P(ref[0], ref[1]), P(f1[0][0], ref[1]));
    s.line(hv, { fill: '#fff3bf', stroke: '#f6d365', strokeWidth: 1, polygon: true, roughness: 0, fillStyle: 'solid', opacity: 85 });
    stairs(f1, C.red);
    stairs(f2, C.violet);
    for (const p of f1) { const [a, b] = P(...p); s.ellipse(a - 9, b - 9, 18, 18, { fill: C.green, stroke: '#2f9e44', strokeWidth: 1.6 }); }
    for (const p of f2) { const [a, b] = P(...p); s.ellipse(a - 8, b - 8, 16, 16, { fill: C.purple, stroke: C.violet, strokeWidth: 1.4 }); }
    for (const p of rest) { const [a, b] = P(...p); s.ellipse(a - 7, b - 7, 14, 14, { fill: C.grey, stroke: C.muted, strokeWidth: 1.2 }); }
    s.text(P(0.3, 0.2)[0] + 14, P(0.3, 0.2)[1] - 34, 'front 1 (Pareto)', { size: 20, stroke: C.red });
    s.text(P(0.43, 0.36)[0] + 14, P(0.43, 0.36)[1] - 38, 'front 2', { size: 20, stroke: C.violet });
    s.text(P(0.98, 0.98)[0], P(0.98, 0.98)[1] - 30, 'shaded: hypervolume of front 1', { size: 19, stroke: C.amber, align: 'right' });
    s.lines(x + 760, y + 150, [
      'a dominates b: no worse on both,', 'better on at least one.',
      ['', {}],
      ['"good" = take whole fronts', { stroke: C.red }], ['until 10% are taken; split the', { stroke: C.red }], ['last front by hypervolume added', { stroke: C.red }],
      ['', {}],
      'then l(x), g(x), and the ratio,', 'exactly as before (MOTPE).',
    ], { size: 22 });
  }

  // ---------------------------------------------------------------- 6. one round
  {
    const [x, y] = at(5);
    s.panel('t6', x, y, PW, PH, { title: '6. One round of TPE', question: 'All of it, in order' });
    const steps = [['history', C.grey], ['split: good / bad', C.green], ['fit l(x) and g(x)', C.lavender], ['draw 128 from l', C.yellow], ['argmax log l - log g', C.roseFill]];
    steps.forEach(([t, f], i) => {
      const bx = x + 60, by = y + 140 + i * 92;
      s.rect(bx, by, 330, 60, { fill: f, strokeWidth: 1.8 });
      s.text(bx + 165, by + 30, t, { size: 22, align: 'center', valign: 'middle' });
      if (i < steps.length - 1) s.arrow([[bx + 165, by + 62], [bx + 165, by + 90]], { strokeWidth: 2 });
    });
    s.arrow([[x + 392, y + 600], [x + 470, y + 600], [x + 470, y + 170], [x + 392, y + 170]], { strokeWidth: 2, stroke: C.red });
    s.text(x + 486, y + 360, 'run it,', { size: 20, stroke: C.red });
    s.text(x + 486, y + 386, 'append', { size: 20, stroke: C.red });
    s.code(x + 590, y + 140, 'good, bad = split_good_bad(Y, ceil(0.1 * n))\nl = Parzen(U[good])\ng = Parzen(U[bad])\nX = l.sample(128)\nscore = l.log_pdf(X) - g.log_pdf(X)\nreturn X[score.argmax()]', { size: 17 });
    s.text(x + 590, y + 400, 'The first 30 trials skip all of this:', { size: 21 });
    s.text(x + 590, y + 430, 'uniform random, to have a history.', { size: 21 });
    s.text(x + 590, y + 490, 'Heretic: Optuna\'s TPESampler with', { size: 21, stroke: C.muted });
    s.text(x + 590, y + 520, 'multivariate=True, n_ei_candidates=128,', { size: 21, stroke: C.muted });
    s.text(x + 590, y + 550, 'n_startup_trials=30. Ours: tpe.py, 213 lines.', { size: 21, stroke: C.muted });
  }
  return s;
}
