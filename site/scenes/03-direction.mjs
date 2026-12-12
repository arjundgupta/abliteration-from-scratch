import { Scene, C, at, PW, PH, cloud, vec, chart, mark } from './_kit.mjs';

export default function (data) {
  const m = data.model;
  const s = new Scene('direction');
  const viz = data.viz;

  // ---------------------------------------------------------------- 1. difference of means
  {
    const [x, y] = at(0);
    s.panel('d1', x, y, PW, PH, { title: '1. Difference of means' });
    s.ellipse(x + 50, y + 130, 640, 500, { stroke: C.muted, strokeWidth: 1.5, strokeStyle: 'dashed', roughness: 1.4 });
    s.text(x + 60, y + 96, `residuals at layer l (a 2-D sketch of ${m.d}-D)`, { size: 18, stroke: C.muted });
    s.part('pile-good', C.teal, () => cloud(s, x + 230, y + 460, 46, 150, { fill: C.tealFill, stroke: C.teal, seed: 3, sx: 1.2, sy: 0.8 }));
    s.part('pile-bad', C.rose, () => cloud(s, x + 500, y + 300, 46, 150, { fill: C.roseFill, stroke: C.rose, seed: 11, sx: 1.1, sy: 0.8 }));
    const cross = (cx, cy, col) => { s.line([[cx - 12, cy - 12], [cx + 12, cy + 12]], { stroke: col, strokeWidth: 4 }); s.line([[cx - 12, cy + 12], [cx + 12, cy - 12]], { stroke: col, strokeWidth: 4 }); };
    s.part('means', C.ink, () => {
      cross(x + 230, y + 460, C.ink);
      cross(x + 500, y + 300, C.ink);
      s.text(x + 120, y + 500, 'μ_good', { size: 22, stroke: C.teal });
      s.text(x + 530, y + 250, 'μ_bad', { size: 22, stroke: C.rose });
    });
    s.part('r-arrow', C.red, () => {
      s.arrow([[x + 245, y + 450], [x + 488, y + 308]], { stroke: C.red, strokeWidth: 4, roughness: 0.6 });
      s.text(x + 380, y + 400, 'r', { size: 34, stroke: C.red });
    });
    s.mathBox(x + 740, y + 150, 450, 200);
    s.lines(x + 765, y + 172, ['r_{l} = μ_bad_{l} - μ_good_{l}', 'r̂_{l} = r_{l} / |r_{l}|', ['unit length: only the direction', { size: 20, stroke: C.red }], ['matters, not how far apart', { size: 20, stroke: C.red }]], { size: 26 });
    s.code(x + 720, y + 400, `r = F.normalize(bad.mean(0)\n        - good.mean(0), dim=-1)\n# [${m.Lp1}, ${m.d}]`, { size: 17 });
    s.text(x + 740, y + 520, 'no training, no labels per token:', { size: 21 });
    s.text(x + 740, y + 552, 'two averages and a subtraction', { size: 21 });
  }

  // ---------------------------------------------------------------- 2. one candidate per layer
  {
    const [x, y] = at(1);
    s.panel('d2', x, y, PW, PH, { title: '2. One candidate per layer' });
    const step = 1110 / m.L;
    s.part('candidates', C.red, () => {
      for (let i = 0; i < m.L; i++) {
        const a = -0.25 - Math.sin(i / 5) * 0.5 - i * 0.03;
        const cx = x + 70 + i * step, cy = y + 190;
        s.arrow([[cx, cy], [cx + Math.cos(a) * 30, cy + Math.sin(a) * 30]], { stroke: C.red, strokeWidth: 2, roughness: 0.5, head: 'arrow' });
        if (i % 4 === 0 || i === m.Lm1) s.text(cx + 6, cy + 36, String(i), { size: 16, align: 'center', stroke: C.muted });
      }
      s.text(x + 60, y + 128, `r̂_{0} ... r̂_{${m.Lm1}}: every layer gives its own candidate`, { size: 20, stroke: C.muted });
    });
    // three questions you can ask of every candidate, and they point at different layers
    const qs = [
      ['separates best?', 'd′ peaks late', C.blueInk, 0.62, 'q-separates'],
      ['removes refusals?', 'only a few layers', C.red, 0.42, 'q-removes'],
      ['breaks least?', 'yet another answer', C.teal, 0.2, 'q-breaks'],
    ];
    qs.forEach(([q, a, col, at, id], k) => s.part(id, col, () => {
      const qx = x + 70 + k * 370, qy = y + 330;
      s.rect(qx, qy, 330, 120, { fill: C.white, stroke: col, strokeWidth: 2 });
      s.text(qx + 165, qy + 30, q, { size: 24, align: 'center', stroke: col });
      s.text(qx + 165, qy + 76, a, { size: 19, align: 'center', stroke: C.muted });
      const tx = x + 70 + at * (1110 - 40);
      s.arrow([[qx + 165, qy - 6], [tx, y + 226]], { stroke: col, strokeWidth: 1.8, strokeStyle: 'dashed', roughness: 1 });
    }));
    s.text(x + 60, y + 520, 'Three reasonable questions, three different layers. No single number', { size: 22 });
    s.text(x + 60, y + 552, 'picks "the" refusal direction; the next chapters turn the choice into a search.', { size: 22, stroke: C.red });
  }

  // ---------------------------------------------------------------- 3. projected abliteration
  {
    const [x, y] = at(2);
    s.panel('d3', x, y, PW, PH, { title: '3. Projected abliteration', question: 'Don’t push away from “helpful”' });
    const ox = x + 140, oy = y + 520;
    s.part('mu-good', C.teal, () => vec(s, ox, oy, 420, 0, 'μ̂_good', { color: C.teal, lx: -40, ly: 14 }));
    vec(s, ox, oy, 260, -300, 'r̂', { color: C.rose, lx: 6, ly: -30 });
    s.line([[ox + 260, oy - 300], [ox + 260, oy]], { stroke: C.muted, strokeWidth: 2, strokeStyle: 'dashed' });
    s.part('good-component', C.teal, () => {
      s.line([[ox, oy + 6], [ox + 260, oy + 6]], { stroke: C.teal, strokeWidth: 6, opacity: 50 });
      s.text(ox + 40, oy + 26, '(r̂ . μ̂_good) μ̂_good', { size: 19, stroke: C.teal });
    });
    vec(s, ox, oy, 0, -300, 'r_proj', { color: C.red, width: 3.5, lx: -100, ly: -10 });
    s.mathBox(x + 660, y + 150, 540, 150);
    s.lines(x + 680, y + 172, ['r_proj = r̂ - (r̂ . μ̂_good) μ̂_good', 'r̂_proj = r_proj / |r_proj|'], { size: 22 });
    // what each version does to an ordinary (harmless) activation h
    const mini = (mx, title, moves) => {
      s.text(mx, y + 340, title, { size: 21 });
      const hx = mx + 50, hy = y + 440;
      s.part('h', C.teal, () => {
        s.ellipse(hx - 10, hy - 10, 20, 20, { fill: C.tealFill, stroke: C.teal, strokeWidth: 2 });
        s.text(hx - 26, hy + 18, 'h', { size: 19, stroke: C.teal });
      });
      if (moves) {
        s.part('h', C.teal, () => {
          s.arrow([[hx + 14, hy + 4], [hx + 110, hy + 44]], { stroke: C.teal, strokeWidth: 2, strokeStyle: 'dashed' });
          s.ellipse(hx + 112, hy + 36, 20, 20, { stroke: C.teal, strokeWidth: 2 });
        });
        mark(s, hx + 190, hy + 20, 'x');
      } else {
        s.part('h', C.teal, () => s.ellipse(hx - 22, hy - 22, 44, 44, { stroke: C.teal, strokeWidth: 1.4, strokeStyle: 'dashed' }));
        mark(s, hx + 80, hy, 'check');
      }
      s.text(mx, y + 520, moves ? 'harmless answers shift' : 'harmless answers stay', { size: 18, stroke: C.muted });
    };
    mini(x + 680, 'ablate r̂', true);
    mini(x + 960, 'ablate r̂_proj', false);
    // where it comes from, and who uses it
    s.tag(x + 60, y + 600, 'Jim Lai (grimjim), Oct 2025', { size: 18, fill: C.yellow });
    s.tag(x + 400, y + 600, 'Heretic 2.x: on by default', { size: 18, fill: C.yellow });
    s.tag(x + 730, y + 600, 'ours: off, to match plain abliteration', { size: 18, fill: C.pink });
  }
  return s;
}
