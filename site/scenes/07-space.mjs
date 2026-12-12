import { Scene, C, at, PW, PH } from './_kit.mjs';

export default function (data) {
  const m = data.model;
  const s = new Scene('space');
  const L = m.Lm1; // index of the last block

  // ---------------------------------------------------------------- 1. ten knobs
  {
    const [x, y] = at(0);
    s.panel('k1', x, y, PW, PH, { title: '1. Ten knobs' });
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
    s.part('ranges', C.ink, () => s.text(cx[1], y + 130, `range (L = ${L})`, { size: 19, stroke: C.muted }));
    s.text(cx[2], y + 130, 'meaning', { size: 19, stroke: C.muted });
    s.line([[x + 50, y + 162], [x + 1190, y + 162]], { strokeWidth: 2 });
    rows.forEach(([a, b, c], i) => {
      const ry = y + 180 + i * 62;
      s.part(i >= 2 ? 'violet-rows' : null, C.violet, () => s.text(cx[0], ry, a, { size: 20, font: 8, stroke: i >= 2 ? C.violet : C.ink }));
      s.part('ranges', C.ink, () => s.text(cx[1], ry, b, { size: 20 }));
      s.text(cx[2], ry, c, { size: 20 });
      s.line([[x + 50, ry + 46], [x + 1190, ry + 46]], { strokeWidth: 1, stroke: '#ced4da' });
    });
    s.part('count', C.red, () => {
      s.text(x + 60, y + 590, 'the last four exist twice: once for attn.o_proj, once for mlp.down_proj', { size: 21, stroke: C.red });
      s.text(x + 60, y + 630, '2 + 4 × 2 = 10 dimensions', { size: 24 });
    });
  }

  // ---------------------------------------------------------------- 2. fractional layer
  {
    const [x, y] = at(1);
    s.panel('k2', x, y, PW, PH, { title: '2. A fractional layer', question: 'direction_index = 16.4' });
    s.part('r16', C.rose, () => {
      s.row(x + 120, y + 300, { n: 8, fill: C.roseFill, size: 22, dots: false });
      s.text(x + 120, y + 340, 'r̂_{16}', { size: 26 });
    });
    s.part('r17', C.rose, () => {
      s.row(x + 120, y + 500, { n: 8, fill: '#ffa8a8', size: 22, dots: false });
      s.text(x + 120, y + 540, 'r̂_{17}', { size: 26 });
    });
    s.part('blend-arrows', C.ink, () => {
      s.fatArrow(x + 420, y + 360, x + 540, y + 360, { label: 'lerp t = 0.4' });
      s.fatArrow(x + 420, y + 450, x + 540, y + 380);
    });
    s.part('r16-4', C.red, () => {
      s.row(x + 600, y + 400, { n: 8, fill: '#ffc0c0', size: 22, dots: false });
      s.text(x + 600, y + 440, 'r̂_{16.4}', { size: 26, stroke: C.red });
    });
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
    s.panel('k3', x, y, PW, PH, { title: '3. The weight kernel' });
    const ox = x + 100, base = y + 540, sx = 900 / m.L, sy = 200;
    const peak = Math.round(m.Lm1 * 0.66) + 0.5, maxw = 1.2, minw = 0.45, dist = Math.round(m.L / 4);
    s.arrow([[ox - 10, base], [ox + m.L * sx + 30, base]], { strokeWidth: 2 });
    s.arrow([[ox, base + 10], [ox, base - 290]], { strokeWidth: 2 });
    s.text(ox + m.L * sx + 30, base + 14, 'layer', { size: 20, align: 'right' });
    s.text(ox + 14, base - 300, 'w(l)', { size: 22 });
    for (let l = 0; l < m.L; l++) {
      const d = Math.abs(l - peak);
      const w = d > dist ? 0 : maxw + (d / dist) * (minw - maxw);
      if (w > 0) s.part('bars', C.violet, () => s.rect(ox + l * sx + sx * 0.18, base - w * sy, sx * 0.64, w * sy, { fill: C.purple, strokeWidth: 1.2, roughness: 0.5, round: false }));
      else s.text(ox + l * sx + sx / 2, base - 26, '0', { size: 15, align: 'center', stroke: C.muted });
    }
    const X = (l) => ox + l * sx + sx / 2, Y = (w) => base - w * sy;
    s.part('tent', C.red, () => s.line([[X(peak - dist), Y(minw)], [X(peak), Y(maxw)], [X(peak + dist), Y(minw)]], { stroke: C.red, strokeWidth: 3 }));
    s.line([[X(peak), Y(maxw)], [X(peak), base]], { stroke: C.red, strokeWidth: 1.5, strokeStyle: 'dashed' });
    s.text(X(peak) + 10, Y(maxw) - 36, 'max_weight', { size: 21, stroke: C.red });
    s.text(X(peak) - 80, base + 20, 'max_weight_position', { size: 19, stroke: C.red });
    s.text(X(peak + dist) + 6, Y(minw) - 30, 'min_weight', { size: 21, stroke: C.red });
    s.arrow([[X(peak), base - 40], [X(peak + dist), base - 40]], { stroke: C.red, strokeWidth: 1.8, head: 'arrow', startHead: 'arrow' });
    s.text(X(peak + dist) + 20, base - 54, 'min_weight_distance', { size: 19, stroke: C.red });
    s.part('formula', C.violet, () => {
      s.mathBox(x + 60, y + 120, 650, 110);
      s.lines(x + 80, y + 136, ['w(l) = max + (|l - peak| / dist) (min - max)', '        if |l - peak| <= dist, else 0'], { size: 22 });
    });
  }

  // ---------------------------------------------------------------- 4. shaped for the optimizer
  {
    const [x, y] = at(3);
    s.panel('k4', x, y, PW, PH, { title: '4. Shaped for the optimizer' });
    const col = [x + 50, x + 450, x + 850];
    const head = (i, a, b) => {
      s.ellipse(col[i], y + 118, 44, 44, { fill: C.yellow, strokeWidth: 2 });
      s.text(col[i] + 22, y + 140, String(i + 1), { size: 24, align: 'center', valign: 'middle' });
      s.text(col[i] + 60, y + 112, a, { size: 22 });
      s.text(col[i] + 60, y + 142, b, { size: 22 });
    };
    // 1. every trial carries every parameter, even the ones it ignores
    head(0, 'direction_index is', 'always sampled');
    s.text(col[0], y + 210, 'one per-layer trial:', { size: 18, stroke: C.muted });
    const tags = [['scope = per layer', C.yellow], ['index = 21.3', C.grey], ['attn.max = 1.21', C.yellow], ['... 7 more', C.yellow]];
    tags.forEach(([t, f], i) => {
      const ty = y + 246 + i * 54;
      s.part(f === C.grey ? 'unused-index' : null, C.muted, () => {
        s.rect(col[0], ty, 250, 42, { fill: f, strokeWidth: 1.4, roughness: 0.6, strokeStyle: f === C.grey ? 'dashed' : 'solid' });
        s.text(col[0] + 14, ty + 21, t, { size: 17, font: 8, valign: 'middle', stroke: f === C.grey ? C.muted : C.ink });
      });
    });
    s.part('unused-index', C.muted, () => {
      s.arrow([[col[0] + 296, y + 330], [col[0] + 262, y + 322]], { stroke: C.red, strokeWidth: 2 });
      s.text(col[0] + 262, y + 338, 'unused,', { size: 18, stroke: C.red });
      s.text(col[0] + 262, y + 360, 'kept', { size: 18, stroke: C.red });
    });
    s.text(col[0], y + 500, 'multivariate TPE needs', { size: 20, stroke: C.red });
    s.text(col[0], y + 526, 'every trial complete', { size: 20, stroke: C.red });

    // 2. min_weight is a fraction, so no range depends on another knob
    head(1, 'min_weight is a', 'fraction of max');
    const bx = col[1] + 2, base = y + 400, tent = [0.3, 0.48, 0.66, 0.84, 1, 0.84, 0.66, 0.48, 0.3];
    tent.forEach((h, i) => s.rect(bx + i * 30, base - h * 170, 22, h * 170, { fill: C.purple, strokeWidth: 1.2, roughness: 0.5, round: false }));
    s.line([[bx - 6, base], [bx + 276, base]], { strokeWidth: 1.8 });
    s.line([[bx + 120, base - 170], [bx + 300, base - 170]], { stroke: C.muted, strokeWidth: 1.4, strokeStyle: 'dashed' });
    s.part('min-weight', C.red, () => s.line([[bx - 6, base - 51], [bx + 300, base - 51]], { stroke: C.red, strokeWidth: 1.4, strokeStyle: 'dashed' }));
    s.text(bx + 304, base - 184, 'max', { size: 19 });
    s.part('min-weight', C.red, () => {
      s.text(bx + 304, base - 64, 'min =', { size: 19, stroke: C.red });
      s.text(bx + 304, base - 40, '0.3 × max', { size: 19, stroke: C.red });
      // the knob itself is always [0, 1]
      const sy = y + 452;
      s.line([[bx, sy], [bx + 270, sy]], { strokeWidth: 3, roughness: 0.4 });
      s.ellipse(bx + 81 - 9, sy - 9, 18, 18, { fill: C.yellow, strokeWidth: 2 });
      s.text(bx - 4, sy + 14, '0', { size: 17 });
      s.text(bx + 262, sy + 14, '1', { size: 17 });
      s.text(bx + 60, sy + 14, 'knob = 0.3', { size: 17, stroke: C.muted });
    });
    s.text(col[1], y + 500, 'no range depends on', { size: 20, stroke: C.red });
    s.text(col[1], y + 526, 'another knob', { size: 20, stroke: C.red });

    // 3. the MLP lower bound is below zero, then clamped: a spike at "off"
    head(2, 'MLP max_weight from', '-0.25, then max(0, w)');
    const nx = col[2] + 30, nw = 300, X = (v) => nx + ((v + 0.25) / 1.75) * nw;
    s.text(nx, y + 210, 'sampled: uniform', { size: 18, stroke: C.muted });
    s.part('pink-slice', C.rose, () => s.rect(X(-0.25), y + 240, X(0) - X(-0.25), 36, { fill: C.roseFill, strokeWidth: 1.2, roughness: 0.5, round: false }));
    s.rect(X(0), y + 240, X(1.5) - X(0), 36, { fill: C.blue, strokeWidth: 1.2, roughness: 0.5, round: false });
    s.part('pink-slice', C.rose, () => s.text(X(-0.25), y + 282, '-0.25', { size: 16, font: 8 }));
    s.text(X(1.5), y + 282, '1.5', { size: 16, font: 8, align: 'right' });
    s.part('pink-spike', C.rose, () => s.text(X(0) + 24, y + 330, 'used: a spike at 0', { size: 18, stroke: C.muted }));
    const hb = y + 470;
    s.part('pink-spike', C.rose, () => s.rect(X(0) - 12, hb - 110, 24, 110, { fill: C.roseFill, strokeWidth: 1.3, roughness: 0.5, round: false }));
    for (let i = 0; i < 8; i++) s.rect(X(0) + 20 + i * 32, hb - 30, 24, 30, { fill: C.blue, strokeWidth: 1.2, roughness: 0.5, round: false });
    s.line([[X(-0.25), hb], [X(1.5), hb]], { strokeWidth: 1.8 });
    s.part('pink-spike', C.rose, () => s.arrow([[X(-0.12), y + 280], [X(-0.2), y + 320], [X(0) - 16, hb - 100]], { stroke: C.red, strokeWidth: 2, curved: true }));
    s.text(col[2], y + 500, '~1 in 7 trials: MLP', { size: 20, stroke: C.red });
    s.text(col[2], y + 526, 'untouched (issue #202)', { size: 20, stroke: C.red });
  }

  // ---------------------------------------------------------------- 5. why not a grid
  {
    const [x, y] = at(4);
    s.panel('k5', x, y, PW, 680, { title: '5. Why not a grid?', question: `10 dimensions × ${m.trial_s} s per point` });
    s.part('grid', C.ink, () => {
      for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) s.ellipse(x + 110 + i * 48, y + 200 + j * 48, 12, 12, { fill: C.ink, strokeWidth: 1, roughness: 0.3 });
      s.text(x + 90, y + 450, '5 values per knob, 2 knobs:', { size: 21 });
      s.text(x + 90, y + 480, '25 trials. Fine.', { size: 21 });
    });
    s.part('grid-cost', C.violet, () => {
      s.mathBox(x + 520, y + 170, 640, 210);
      s.lines(x + 545, y + 190, ['5^{10} = 9,765,625 trials', `x ${m.trial_s} s = ${Math.round((9765625 * m.trial_s) / 1e6)} million seconds`, [`= ${((9765625 * m.trial_s) / 31536000).toFixed(1)} years on ${m.hw_short}`, { stroke: C.red, size: 30 }]], { size: 28 });
    });
    // we get ~100 trials: spread them evenly, or let each one steer the next
    const box = (bx, title, pts, col) => {
      s.text(bx, y + 410, title, { size: 21 });
      s.rect(bx, y + 444, 290, 150, { fill: C.white, strokeWidth: 1.5, roughness: 0.7 });
      s.ellipse(bx + 200, y + 470, 70, 70, { fill: C.green, stroke: '#2f9e44', strokeWidth: 1, opacity: 45 });
      pts.forEach(([u, v]) => s.ellipse(bx + 10 + u * 262, y + 452 + v * 126, 10, 10, { fill: col, stroke: col, strokeWidth: 1, roughness: 0.3 }));
    };
    let q = 7;
    const rnd = () => { q = (q * 9301 + 49297) % 233280; return q / 233280; };
    const spread = Array.from({ length: 30 }, () => [rnd(), rnd()]);
    const steer = [...Array.from({ length: 10 }, () => [rnd(), rnd()]), ...Array.from({ length: 20 }, () => [0.84 + (rnd() - 0.5) * 0.26, 0.42 + (rnd() - 0.5) * 0.42])];
    s.part('random-box', C.muted, () => box(x + 520, 'random: evenly, blind', spread, C.muted));
    s.part('tpe-box', C.amber, () => box(x + 860, 'TPE: where it went well', steer, C.amber));
    s.text(x + 870, y + 606, 'green: where trials score well', { size: 16, stroke: '#2f9e44' });
  }
  return s;
}
