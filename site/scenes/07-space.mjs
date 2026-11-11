import { Scene, C, at, PW, PH } from './_kit.mjs';

export default function (data) {
  const m = data.model;
  const s = new Scene('space');
  const L = m.Lm1; // index of the last block

  // ---------------------------------------------------------------- 1. ten knobs
  {
    const [x, y] = at(0);
    s.panel('k1', x, y, PW, PH, { title: '1. Ten knobs', question: 'Everything one trial needs' });
    const rows = [
      ['direction_scope', 'global | per layer', 'one r for all layers, or each its own'],
      ['direction_index', '[0.4L, 0.9L]', 'which layer\'s r (fractional!)'],
      ['max_weight', 'attn [0.8, 1.5] mlp [-0.25, 1.5]', 'height of the tent'],
      ['max_weight_position', '[0.6L, L]', 'where the peak sits'],
      ['min_weight', '[0, 1] x max_weight', 'height at the edges'],
      ['min_weight_distance', '[1, 0.6L]', 'half-width of the tent'],
    ];
    const cx = [x + 60, x + 400, x + 790];
    s.text(cx[0], y + 130, 'parameter', { size: 19, stroke: C.muted });
    s.text(cx[1], y + 130, `range (L = ${L})`, { size: 19, stroke: C.muted });
    s.text(cx[2], y + 130, 'meaning', { size: 19, stroke: C.muted });
    s.line([[x + 50, y + 162], [x + 1190, y + 162]], { strokeWidth: 2 });
    rows.forEach(([a, b, c], i) => {
      const ry = y + 180 + i * 62;
      s.text(cx[0], ry, a, { size: 20, font: 8, stroke: i >= 2 ? C.violet : C.ink });
      s.text(cx[1], ry, b, { size: 20 });
      s.text(cx[2], ry, c, { size: 20 });
      s.line([[x + 50, ry + 46], [x + 1190, ry + 46]], { strokeWidth: 1, stroke: '#ced4da' });
    });
    s.text(x + 60, y + 590, 'the last four exist twice: once for attn.o_proj, once for mlp.down_proj', { size: 21, stroke: C.red });
    s.text(x + 60, y + 630, '2 + 4 x 2 = 10 dimensions', { size: 24 });
  }

  // ---------------------------------------------------------------- 2. fractional layer
  {
    const [x, y] = at(1);
    s.panel('k2', x, y, PW, PH, { title: '2. A fractional layer', question: 'direction_index = 16.4' });
    s.row(x + 120, y + 300, { n: 8, fill: C.roseFill, size: 22, dots: false });
    s.text(x + 120, y + 340, 'r̂_{16}', { size: 26 });
    s.row(x + 120, y + 500, { n: 8, fill: '#ffa8a8', size: 22, dots: false });
    s.text(x + 120, y + 540, 'r̂_{17}', { size: 26 });
    s.fatArrow(x + 420, y + 360, x + 540, y + 360, { label: 'lerp t = 0.4' });
    s.fatArrow(x + 420, y + 450, x + 540, y + 380);
    s.row(x + 600, y + 400, { n: 8, fill: '#ffc0c0', size: 22, dots: false });
    s.text(x + 600, y + 440, 'r̂_{16.4}', { size: 26, stroke: C.red });
    s.mathBox(x + 830, y + 150, 360, 150);
    s.lines(x + 850, y + 170, ['r = (1-t) r̂_{16} + t r̂_{17}', 'r̂_{16.4} = r / |r|'], { size: 24 });
    s.text(x + 830, y + 350, 'Neighbouring directions are', { size: 21 });
    s.text(x + 830, y + 380, 'similar, so blends are sensible', { size: 21 });
    s.text(x + 830, y + 410, 'candidates too. The optimizer', { size: 21 });
    s.text(x + 830, y + 440, 'gets a continuous knob instead', { size: 21 });
    s.text(x + 830, y + 470, `of ${m.L} unrelated choices.`, { size: 21 });
    s.text(x + 830, y + 540, '"per layer" ignores this knob:', { size: 21, stroke: C.red });
    s.text(x + 830, y + 570, 'block l uses its own r̂_{l}.', { size: 21, stroke: C.red });
  }

  // ---------------------------------------------------------------- 3. the tent
  {
    const [x, y] = at(2);
    s.panel('k3', x, y, PW, PH, { title: '3. The weight kernel', question: 'A tent over the layers' });
    const ox = x + 100, base = y + 540, sx = 900 / m.L, sy = 200;
    const peak = Math.round(m.Lm1 * 0.66) + 0.5, maxw = 1.2, minw = 0.45, dist = Math.round(m.L / 4);
    s.arrow([[ox - 10, base], [ox + m.L * sx + 30, base]], { strokeWidth: 2 });
    s.arrow([[ox, base + 10], [ox, base - 290]], { strokeWidth: 2 });
    s.text(ox + m.L * sx + 30, base + 14, 'layer', { size: 20, align: 'right' });
    s.text(ox + 14, base - 300, 'w(l)', { size: 22 });
    for (let l = 0; l < m.L; l++) {
      const d = Math.abs(l - peak);
      const w = d > dist ? 0 : maxw + (d / dist) * (minw - maxw);
      if (w > 0) s.rect(ox + l * sx + sx * 0.18, base - w * sy, sx * 0.64, w * sy, { fill: C.purple, strokeWidth: 1.2, roughness: 0.5, round: false });
      else s.text(ox + l * sx + sx / 2, base - 26, '0', { size: 15, align: 'center', stroke: C.muted });
    }
    const X = (l) => ox + l * sx + sx / 2, Y = (w) => base - w * sy;
    s.line([[X(peak - dist), Y(minw)], [X(peak), Y(maxw)], [X(peak + dist), Y(minw)]], { stroke: C.red, strokeWidth: 3 });
    s.line([[X(peak), Y(maxw)], [X(peak), base]], { stroke: C.red, strokeWidth: 1.5, strokeStyle: 'dashed' });
    s.text(X(peak) + 10, Y(maxw) - 36, 'max_weight', { size: 21, stroke: C.red });
    s.text(X(peak) - 80, base + 20, 'max_weight_position', { size: 19, stroke: C.red });
    s.text(X(peak + dist) + 6, Y(minw) - 30, 'min_weight', { size: 21, stroke: C.red });
    s.arrow([[X(peak), base - 40], [X(peak + dist), base - 40]], { stroke: C.red, strokeWidth: 1.8, head: 'arrow', startHead: 'arrow' });
    s.text(X(peak + dist) + 20, base - 54, 'min_weight_distance', { size: 19, stroke: C.red });
    s.mathBox(x + 60, y + 120, 650, 110);
    s.lines(x + 80, y + 136, ['w(l) = max + (|l - peak| / dist) (min - max)', '        if |l - peak| <= dist, else 0'], { size: 22 });
  }

  // ---------------------------------------------------------------- 4. shaped for the optimizer
  {
    const [x, y] = at(0, 1);
    s.panel('k4', x, y, PW, PH, { title: '4. Shaped for the optimizer', question: 'Odd choices with good reasons' });
    const items = [
      ['direction_index is always sampled,', 'even when scope = "per layer".', 'Multivariate TPE needs every trial to have every parameter.'],
      ['min_weight is a fraction of max_weight.', 'A range like [0, max_weight] would depend on', 'another parameter, which TPE can\'t model.'],
      ['MLP max_weight starts at -0.25, then', 'max(0, w). About 1 in 7 random draws lands', 'on exactly 0: "leave the MLP alone" (issue #202).'],
    ];
    items.forEach((lines, i) => {
      const iy = y + 140 + i * 165;
      s.ellipse(x + 60, iy, 44, 44, { fill: C.yellow, strokeWidth: 2 });
      s.text(x + 82, iy + 22, String(i + 1), { size: 24, align: 'center', valign: 'middle' });
      s.text(x + 130, iy, lines[0], { size: 23 });
      s.text(x + 130, iy + 34, lines[1], { size: 23 });
      s.text(x + 130, iy + 72, lines[2], { size: 21, stroke: C.red });
    });
    // tiny histogram of the clamp
    const hx = x + 880, hy = y + 230;
    s.text(hx, hy - 60, 'mlp max_weight samples', { size: 19, stroke: C.muted });
    const heights = [0, 0, 0, 0, 0, 0, 0];
    s.rect(hx, hy + 180 - 150, 26, 150, { fill: C.roseFill, strokeWidth: 1.3, roughness: 0.5, round: false });
    for (let i = 0; i < 9; i++) s.rect(hx + 40 + i * 30, hy + 180 - 62, 22, 62, { fill: C.blue, strokeWidth: 1.2, roughness: 0.5, round: false });
    void heights;
    s.line([[hx - 10, hy + 180], [hx + 320, hy + 180]], { strokeWidth: 1.8 });
    s.text(hx + 13, hy + 190, '0', { size: 18, align: 'center' });
    s.text(hx + 300, hy + 190, '1.5', { size: 18, align: 'center' });
    s.text(hx - 10, hy + 230, 'a spike of probability at 0', { size: 19, stroke: C.red });
  }

  // ---------------------------------------------------------------- 5. why not a grid
  {
    const [x, y] = at(1, 1);
    s.panel('k5', x, y, PW, PH, { title: '5. Why not a grid?', question: `10 dimensions x ${m.trial_s} s per point` });
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) s.ellipse(x + 100 + i * 40, y + 200 + j * 40, 12, 12, { fill: C.ink, strokeWidth: 1, roughness: 0.3 });
    s.text(x + 90, y + 450, '5 values per knob, 2 knobs:', { size: 21 });
    s.text(x + 90, y + 480, '25 trials. Fine.', { size: 21 });
    s.mathBox(x + 520, y + 170, 640, 210);
    s.lines(x + 545, y + 190, ['5^{10} = 9,765,625 trials', `x ${m.trial_s} s = ${Math.round((9765625 * m.trial_s) / 1e6)} million seconds`, [`= ${((9765625 * m.trial_s) / 31536000).toFixed(1)} years on ${m.hw_short}`, { stroke: C.red, size: 30 }]], { size: 28 });
    s.text(x + 520, y + 440, 'We get about 100 trials. Random search spends them', { size: 22 });
    s.text(x + 520, y + 472, 'evenly everywhere. We need a sampler that learns', { size: 22 });
    s.text(x + 520, y + 504, 'from each trial where the next one should go.', { size: 22 });
  }
  return s;
}
