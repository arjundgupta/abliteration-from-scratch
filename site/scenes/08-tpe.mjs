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
    s.part('ten-numbers', '#e0a800', () => {
      knobs.forEach((k, i) => { s.rect(x + 60, y + 160 + i * 58, 250, 44, { fill: C.yellow, strokeWidth: 1.3, roughness: 0.7 }); s.text(x + 76, y + 182 + i * 58, k, { size: 18, valign: 'middle', font: 8 }); });
      s.text(x + 60, y + 470, 'x: one point in 10-D', { size: 21 });
    });
    s.fatArrow(x + 330, y + 300, x + 420, y + 300);
    s.part('black-box', C.ink, () => {
      s.rect(x + 440, y + 190, 330, 230, { fill: '#343a40', stroke: C.ink, strokeWidth: 2.5 });
      s.text(x + 605, y + 250, 'edit the weights', { size: 22, align: 'center', stroke: C.white });
      s.text(x + 605, y + 290, 'generate 100 x 100', { size: 22, align: 'center', stroke: C.white });
      s.text(x + 605, y + 330, 'score', { size: 22, align: 'center', stroke: C.white });
      s.text(x + 605, y + 375, `~${m.trial_s} s`, { size: 26, align: 'center', stroke: C.yellow });
    });
    s.fatArrow(x + 790, y + 300, x + 880, y + 300);
    s.part('two-numbers', C.ink, () => {
      s.rect(x + 900, y + 230, 260, 130, { fill: C.white, strokeWidth: 2 });
      s.text(x + 920, y + 252, 'refusals = 0.07', { size: 22, stroke: C.rose });
      s.text(x + 920, y + 300, 'KL = 0.041', { size: 22, stroke: C.blueInk });
    });
    s.lines(x + 380, y + 530, [
      ['no gradient: generation and keyword matching aren\'t differentiable', { stroke: C.red }],
      ['refusals move in steps of 1/100; two numbers, not one', { stroke: C.red }],
      'so: let every finished trial choose the next (Bayesian optimization)',
    ], { size: 21 });
  }

  // ---------------------------------------------------------------- 2. split
  {
    const [x, y] = at(1);
    s.panel('t2', x, y, PW, PH, { title: '2. Split the history' });
    const ys = [0.81, 0.12, 0.55, 0.92, 0.33, 0.07, 0.66, 0.41, 0.98, 0.21, 0.74, 0.15, 0.5, 0.88, 0.29, 0.62, 0.05, 0.37, 0.95, 0.58];
    const xs = [0.1, 0.62, 0.3, 0.05, 0.48, 0.71, 0.2, 0.42, 0.93, 0.55, 0.15, 0.66, 0.35, 0.85, 0.52, 0.25, 0.68, 0.45, 0.98, 0.78];
    const sorted = ys.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
    const nGood = 2;
    const good = new Set(sorted.slice(0, nGood).map((p) => p[1]));
    // left: the history as a row of cells, sorted by score; cell size = score (B1 style), split by the γ line
    s.text(x + 60, y + 130, 'trials, sorted by score (lower is better)', { size: 20, stroke: C.muted });
    s.text(x + 60, y + 158, 'cell size = score', { size: 18, stroke: C.muted });
    const cy0 = y + 330;
    // good-trials / bad-trials span both halves: the same trials, left by score, right by x
    sorted.forEach(([v, i], k) => {
      const sz = 10 + v * 24, cx = x + 74 + k * 28;
      s.part(good.has(i) ? 'good-trials' : 'bad-trials', good.has(i) ? '#2f9e44' : C.muted, () => s.rect(cx - sz / 2, cy0 - sz / 2, sz, sz, { fill: good.has(i) ? C.green : C.grey, stroke: good.has(i) ? '#2f9e44' : C.ink, strokeWidth: 1.2, roughness: 0.6, angle: -0.42 }));
    });
    const gx = x + 74 + nGood * 28 - 14;
    s.part('split-line', C.red, () => {
      s.line([[gx, y + 230], [gx, y + 430]], { stroke: C.red, strokeWidth: 3, strokeStyle: 'dashed' });
      s.text(gx + 8, y + 214, 'γ = 10%: the split', { size: 22, stroke: C.red });
    });
    s.part('good-trials', '#2f9e44', () => {
      s.bracket(x + 60, gx - 4, y + 400, '', { h: -10 });
      s.text(x + 56, y + 440, 'good', { size: 20, stroke: '#2f9e44' });
    });
    s.part('bad-trials', C.muted, () => s.text(gx + 16, y + 440, 'bad (everything else)', { size: 20, stroke: C.muted }));
    s.text(x + 60, y + 500, '×n trials: the split moves as the history grows', { size: 19, stroke: C.muted });
    // right: where they are in x
    const ax = x + 660, ay = y + 400, aw = 520;
    s.arrow([[ax, ay], [ax + aw, ay]], { strokeWidth: 2 });
    s.text(ax + aw, ay + 14, 'x (one knob)', { size: 19, align: 'right' });
    xs.forEach((v, i) => {
      const g = good.has(i);
      s.part(g ? 'good-trials' : 'bad-trials', g ? '#2f9e44' : C.muted, () => s.ellipse(ax + v * (aw - 20) - 9, ay - 30 - (g ? 0 : 0) - 9, 18, 18, { fill: g ? C.green : C.grey, stroke: g ? '#2f9e44' : C.muted, strokeWidth: 1.4 }));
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
    s.panel('t3', x, y, PW, 600, { title: '3. Why l(x) / g(x)?' });
    // three steps left to right: what we want, what TPE models, what falls out
    const F = { font: 8, size: 18 };
    const box = (bx, w, head, rows, color = C.ink, fill = C.white) => {
      s.rect(bx, y + 120, w, 190, { fill, stroke: color, strokeWidth: 2, roughness: 0.7 });
      s.text(bx + 20, y + 140, head, { size: 23, stroke: color });
      rows.forEach((r, i) => s.text(bx + 20, y + 196 + i * 30, r, { ...F, stroke: color }));
    };
    s.part('ei-line', C.ink, () => box(x + 60, 330, 'Want', [
      'EI(x): how far below y*',
      'a trial at x should land',
      'needs p(y | x): unknown',
    ]));
    s.part('bayes-line', C.ink, () => {
      s.fatArrow(x + 402, y + 215, x + 470, y + 215, { thick: 10, head: 22, headLen: 22 });
      s.text(x + 436, y + 262, 'Bayes', { size: 19, align: 'center', stroke: C.muted });
      box(x + 482, 330, 'Have', [
        'p(x|y) = l(x)  if y < y*',
        '         g(x)  otherwise',
        'p(y < y*) = γ',
      ], '#2f9e44');
    });
    s.part('result-lines', C.red, () => {
      s.fatArrow(x + 824, y + 215, x + 870, y + 215, { thick: 10, head: 22, headLen: 22, fill: C.red });
      box(x + 882, 298, 'So', [
        'EI(x) scales as',
        '1 / (γ + (1-γ) g/l),',
        'so it grows with l / g',
      ], C.red);
    });
    // the same fact as a picture: where l beats g most is where the next trial goes
    const ax = x + 60, ay = y + 550, aw = 760, ah = 120, N = 80, X = (u) => ax + u * aw;
    const lp = [0.62, 0.68, 0.7], gp = [0.1, 0.2, 0.3, 0.42, 0.5, 0.85, 0.93];
    const dens = (pts, u) => (pts.reduce((a, m) => a + gauss(u, m, 0.07), 0) + 0.3) / (pts.length + 1);
    s.arrow([[ax - 6, ay], [ax + aw + 20, ay]], { strokeWidth: 2 });
    s.text(ax + aw + 20, ay + 10, 'x', { size: 19, align: 'right' });
    const L = [], G = []; let best = 0, bu = 0;
    for (let k = 0; k <= N; k++) {
      const u = k / N, l = dens(lp, u), g = dens(gp, u);
      L.push([X(u), ay - l * ah * 1.4]); G.push([X(u), ay - g * ah * 2.2]);
      if (l / g > best) { best = l / g; bu = u; }
    }
    s.line(G, { stroke: C.muted, strokeWidth: 2.5, roughness: 0.6 });
    s.line(L, { stroke: '#2f9e44', strokeWidth: 2.5, roughness: 0.6 });
    s.text(X(0.24), ay - 112, 'g(x)', { size: 21, stroke: C.muted });
    s.text(X(0.55) - 70, ay - 118, 'l(x)', { size: 21, stroke: '#2f9e44' });
    s.part('result-lines', C.red, () => {
      s.line([[X(bu), ay - 150], [X(bu), ay]], { stroke: C.red, strokeWidth: 2.5, strokeStyle: 'dashed' });
      s.text(X(bu) + 14, ay - 150, 'largest l / g: the next trial', { size: 21, stroke: C.red });
    });
    s.text(x + 900, y + 440, 'Bergstra et al. (2011).', { size: 18, stroke: C.muted });
    s.text(x + 900, y + 468, 'y* never appears again:', { size: 18, stroke: C.muted });
    s.text(x + 900, y + 496, 'only the split does.', { size: 18, stroke: C.muted });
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
      s.part('green-bumps', '#2f9e44', () => {
        s.line(pts, { stroke: '#2f9e44', strokeWidth: 1.4, opacity: 70 });
        s.ellipse(X(m) - 7, ay - 7, 14, 14, { fill: C.green, stroke: '#2f9e44', strokeWidth: 1.3 });
      });
    }
    s.part('grey-dots', C.muted, () => { for (const m of badPts) s.ellipse(X(m) - 6, ay + 14, 12, 12, { fill: C.grey, stroke: C.muted, strokeWidth: 1.2 }); });
    s.part('grey-curve', C.muted, () => s.line(gCurve, { stroke: C.muted, strokeWidth: 3, curved: true }));
    s.line(lCurve, { stroke: '#2f9e44', strokeWidth: 3.5, curved: true });
    s.text(X(0.72) + 10, ay - ah * 0.86, 'l(x)', { size: 26, stroke: '#2f9e44' });
    s.part('grey-curve', C.muted, () => s.text(X(0.2), ay - 150, 'g(x)', { size: 26, stroke: C.muted }));
    s.mathBox(x + 800, y + 140, 410, 290);
    // in a few calls, so the bandwidth lines can be a part (each call carries on where the last stopped)
    let ly = y + 158;
    const lines = (items) => { ly = s.lines(x + 816, ly, items, { size: 21, gap: 1.25 }); };
    lines(['l(x) = 1/(n+1) [ Σ_i N(x; x_i, σ)', '        + N(x; 0.5, 1) ]']);
    s.part('bandwidth', C.red, () => lines([['σ = 0.2 n^{-1/(d+4)}', { stroke: C.red }]]));
    lines([['truncated to [0, 1]', { size: 21 }]]);
    s.part('bandwidth', C.red, () => lines([['σ at least 1 / min(100, n + 2)', { size: 21 }]]));
    s.text(x + 830, y + 470, 'Knobs are rescaled to [0, 1]', { size: 20 });
    s.text(x + 830, y + 500, 'first. The wide "prior" bump', { size: 20 });
    s.text(x + 830, y + 530, 'keeps l(x) > 0 everywhere, so', { size: 20 });
    s.text(x + 830, y + 560, 'the search never fully stops', { size: 20 });
    s.text(x + 830, y + 590, 'exploring.', { size: 20 });
  }

  // ---------------------------------------------------------------- 6. one round
  {
    const [x, y] = at(5);
    s.panel('t6', x, y, PW, PH, { title: '6. One round of TPE' });
    const steps = [['history', C.grey], ['split: good / bad', C.green], ['fit l(x) and g(x)', C.lavender], ['draw 128 from l', C.yellow], ['argmax log l - log g', C.roseFill]];
    s.part('round-column', C.ink, () => steps.forEach(([t, f], i) => {
      const bx = x + 60, by = y + 140 + i * 92;
      s.rect(bx, by, 330, 60, { fill: f, strokeWidth: 1.8 });
      s.text(bx + 165, by + 30, t, { size: 22, align: 'center', valign: 'middle' });
      if (i < steps.length - 1) s.arrow([[bx + 165, by + 62], [bx + 165, by + 90]], { strokeWidth: 2 });
    }));
    s.part('loop-arrow', C.red, () => {
      s.arrow([[x + 392, y + 600], [x + 470, y + 600], [x + 470, y + 170], [x + 392, y + 170]], { strokeWidth: 2, stroke: C.red });
      s.text(x + 486, y + 360, 'run it,', { size: 20, stroke: C.red });
      s.text(x + 486, y + 386, 'append', { size: 20, stroke: C.red });
    });
    s.part('ask-code', C.ink, () => s.code(x + 590, y + 140, 'good, bad = split_good_bad(Y, ceil(0.1 * n))\nl = Parzen(U[good])\ng = Parzen(U[bad])\nX = l.sample(128)\nscore = l.log_pdf(X) - g.log_pdf(X)\nreturn X[score.argmax()]', { size: 17 }));
    s.text(x + 590, y + 400, 'The first 30 trials skip all of this:', { size: 21 });
    s.text(x + 590, y + 430, 'uniform random, to have a history.', { size: 21 });
    s.text(x + 590, y + 490, 'Heretic: Optuna\'s TPESampler with', { size: 21, stroke: C.muted });
    s.text(x + 590, y + 520, 'multivariate=True, n_ei_candidates=128,', { size: 21, stroke: C.muted });
    s.text(x + 590, y + 550, 'n_startup_trials=30. Ours: tpe.py, 213 lines.', { size: 21, stroke: C.muted });
  }
  return s;
}
