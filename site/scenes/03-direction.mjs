import { Scene, C, at, PW, PH, cloud, vec, chart } from './_kit.mjs';

export default function (data) {
  const m = data.model;
  const s = new Scene('direction');
  const viz = data.viz;

  // ---------------------------------------------------------------- 1. difference of means
  {
    const [x, y] = at(0);
    s.panel('d1', x, y, PW, PH, { title: '1. Difference of means', question: 'What separates the two piles?' });
    s.ellipse(x + 50, y + 130, 640, 500, { stroke: C.muted, strokeWidth: 1.5, strokeStyle: 'dashed', roughness: 1.4 });
    s.text(x + 80, y + 140, `residuals at layer l (a 2-D sketch of ${m.d}-D)`, { size: 18, stroke: C.muted });
    cloud(s, x + 230, y + 460, 46, 150, { fill: C.tealFill, stroke: C.teal, seed: 3, sx: 1.2, sy: 0.8 });
    cloud(s, x + 500, y + 300, 46, 150, { fill: C.roseFill, stroke: C.rose, seed: 11, sx: 1.1, sy: 0.8 });
    const cross = (cx, cy, col) => { s.line([[cx - 12, cy - 12], [cx + 12, cy + 12]], { stroke: col, strokeWidth: 4 }); s.line([[cx - 12, cy + 12], [cx + 12, cy - 12]], { stroke: col, strokeWidth: 4 }); };
    cross(x + 230, y + 460, C.ink);
    cross(x + 500, y + 300, C.ink);
    s.text(x + 120, y + 500, 'μ_good', { size: 22, stroke: C.teal });
    s.text(x + 530, y + 250, 'μ_bad', { size: 22, stroke: C.rose });
    s.arrow([[x + 245, y + 450], [x + 488, y + 308]], { stroke: C.red, strokeWidth: 4, roughness: 0.6 });
    s.text(x + 380, y + 400, 'r', { size: 34, stroke: C.red });
    s.mathBox(x + 740, y + 150, 450, 200);
    s.lines(x + 765, y + 172, ['r_{l} = μ_bad_{l} - μ_good_{l}', 'r̂_{l} = r_{l} / |r_{l}|', ['unit length: only the direction', { size: 20, stroke: C.red }], ['matters, not how far apart', { size: 20, stroke: C.red }]], { size: 26 });
    s.code(x + 740, y + 400, `r = F.normalize(bad.mean(0) - good.mean(0),\n                dim=-1)   # [${m.Lp1}, ${m.d}]`, { size: 17 });
    s.text(x + 740, y + 520, 'no training, no labels per token:', { size: 21 });
    s.text(x + 740, y + 552, 'two averages and a subtraction', { size: 21 });
  }

  // ---------------------------------------------------------------- 2. one candidate per layer
  {
    const [x, y] = at(1);
    s.panel('d2', x, y, PW, PH, { title: '2. One candidate per layer', question: 'Which one is "the" refusal direction?' });
    const step = 1110 / m.L;
    for (let i = 0; i < m.L; i++) {
      const a = -0.25 - Math.sin(i / 5) * 0.5 - i * 0.03;
      const cx = x + 70 + i * step, cy = y + 190;
      s.arrow([[cx, cy], [cx + Math.cos(a) * 30, cy + Math.sin(a) * 30]], { stroke: C.red, strokeWidth: 2, roughness: 0.5, head: 'arrow' });
      if (i % 4 === 0 || i === m.Lm1) s.text(cx + 6, cy + 24, String(i), { size: 16, align: 'center', stroke: C.muted });
    }
    s.text(x + 60, y + 245, `r̂_{0} ... r̂_{${m.Lm1}}: every layer gives its own candidate`, { size: 20 });
    const sep = viz?.separation ? viz.separation.slice(1) : Array.from({ length: m.L }, (_, i) => 3 * Math.exp(-(((i - 15) / 7) ** 2)) + 0.5);
    const mx = Math.ceil(Math.max(...sep));
    chart(s, x + 110, y + 330, 620, 270, {
      xr: [0, m.Lm1], yr: [0, mx], xticks: [0, Math.round(m.Lm1 / 4), Math.round(m.Lm1 / 2), Math.round((3 * m.Lm1) / 4), m.Lm1], yticks: [0, Math.round(mx / 2), mx],
      line: sep.map((v, i) => [i, v]), points: sep.map((v, i) => ({ x: i, y: v, size: 8, fill: C.blue })),
      xlabel: 'layer', ylabel: 'how cleanly r splits the piles (d′)',
    });
    const peak = sep.indexOf(Math.max(...sep));
    s.text(x + 820, y + 350, `cleanest split: layer ${peak}`, { size: 22, stroke: C.red });
    s.text(x + 820, y + 400, 'but "splits the piles best"', { size: 21 });
    s.text(x + 820, y + 430, 'is not "removes refusals best"', { size: 21 });
    s.text(x + 820, y + 460, 'or "breaks the least"', { size: 21 });
    s.text(x + 820, y + 520, 'choosing is the hard part.', { size: 22, stroke: C.red });
    s.text(x + 820, y + 552, 'Heretic turns it into a', { size: 22, stroke: C.red });
    s.text(x + 820, y + 584, 'search problem.', { size: 22, stroke: C.red });
  }

  // ---------------------------------------------------------------- 3. projected abliteration
  {
    const [x, y] = at(2);
    s.panel('d3', x, y, PW, PH, { title: '3. Projected abliteration', question: 'Don\'t push away from "helpful"' });
    const ox = x + 140, oy = y + 520;
    vec(s, ox, oy, 420, 0, 'μ̂_good', { color: C.teal, lx: -40, ly: 14 });
    vec(s, ox, oy, 260, -300, 'r̂', { color: C.rose, lx: 6, ly: -30 });
    s.line([[ox + 260, oy - 300], [ox + 260, oy]], { stroke: C.muted, strokeWidth: 2, strokeStyle: 'dashed' });
    s.line([[ox, oy + 6], [ox + 260, oy + 6]], { stroke: C.teal, strokeWidth: 6, opacity: 50 });
    s.text(ox + 40, oy + 26, '(r̂ . μ̂_good) μ̂_good', { size: 19, stroke: C.teal });
    vec(s, ox, oy, 0, -300, 'r_proj', { color: C.red, width: 3.5, lx: -100, ly: -10 });
    s.mathBox(x + 660, y + 150, 540, 150);
    s.lines(x + 680, y + 172, ['r_proj = r̂ - (r̂ . μ̂_good) μ̂_good', 'r̂_proj = r_proj / |r_proj|'], { size: 22 });
    s.text(x + 690, y + 340, 'Part of r̂ points along the average', { size: 21 });
    s.text(x + 690, y + 370, 'harmless activation. Removing that part', { size: 21 });
    s.text(x + 690, y + 400, 'would also push the model away from', { size: 21 });
    s.text(x + 690, y + 430, 'how it normally answers.', { size: 21 });
    s.text(x + 690, y + 490, 'Jim Lai (grimjim), Oct 2025.', { size: 20, stroke: C.muted });
    s.text(x + 690, y + 520, 'Heretic 2.x: on by default.', { size: 20, stroke: C.muted });
    s.text(x + 690, y + 550, 'Ours: off, to match plain abliteration.', { size: 20, stroke: C.red });
  }
  return s;
}
