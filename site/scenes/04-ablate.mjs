import { Scene, C, at, PW, PH, vec } from './_kit.mjs';

export default function (data) {
  const m = data.model;
  const s = new Scene('ablate');

  // ---------------------------------------------------------------- 1. hook
  {
    const [x, y] = at(0);
    s.panel('a1', x, y, PW, PH, { title: '1. At inference time: a hook' });
    const ox = x + 120, oy = y + 560;
    s.line([[ox - 40, oy], [ox + 520, oy]], { stroke: C.muted, strokeWidth: 1.5, strokeStyle: 'dashed' });
    s.text(ox + 380, oy + 14, 'everything ⊥ r', { size: 20, stroke: C.muted });
    vec(s, ox, oy, 0, -330, 'r̂', { color: C.rose, lx: -36, ly: 0 });
    vec(s, ox, oy, 330, -250, 'x', { color: C.blueInk, width: 3.5 });
    s.part('r-drop', C.red, () => {
      s.line([[ox + 330, oy - 250], [ox + 330, oy]], { stroke: C.red, strokeWidth: 2.5, strokeStyle: 'dashed' });
      s.text(ox + 345, oy - 150, '(r̂ᵀx) r̂', { size: 22, stroke: C.red });
      s.text(ox + 345, oy - 120, 'remove this part', { size: 19, stroke: C.red });
    });
    s.part('x-prime', C.blueInk, () => vec(s, ox, oy, 330, 0, "x'", { color: C.blueInk, width: 4, ly: -40 }));
    s.mathBox(x + 700, y + 140, 490, 130);
    s.lines(x + 724, y + 160, ["x' = x - (r̂ᵀx) r̂", '(at every layer, every token)'], { size: 26 });
    s.part('hook', C.ink, () => s.code(x + 700, y + 310, 'def hook(module, inp, out):\n    proj = (out @ r)[..., None] * r\n    return out - proj', { size: 18 }));
    s.text(x + 700, y + 470, "Labonne's article does this first,", { size: 21 });
    s.text(x + 700, y + 500, 'with TransformerLens hooks on every', { size: 21 });
    s.text(x + 700, y + 530, 'residual stream position. It works,', { size: 21 });
    s.text(x + 700, y + 560, 'but it lives in the inference code.', { size: 21, stroke: C.red });
  }

  // ---------------------------------------------------------------- 2. into the weights
  {
    const [x, y] = at(1);
    s.panel('a2', x, y, PW, PH, { title: '2. Bake it into the weights' });
    s.text(x + 60, y + 140, 'A writer W adds Wh to the stream. Project its output:', { size: 22 });
    // (I - r r^T) W  =  W'
    const gy = y + 220;
    s.text(x + 60, gy + 70, '(', { size: 120 });
    s.part('identity', '#e0a800', () => s.grid(x + 100, gy + 20, 7, 7, { size: 20, fill: (i, j) => (i === j ? C.yellow : C.white), fills: (i, j) => (i === j ? '#fff3bf' : C.white) }));
    s.text(x + 255, gy + 75, '-', { size: 40 });
    s.part('rank-one', C.rose, () => {
      s.vec(x + 290, gy + 20, 7, { size: 20, fill: C.roseFill });
      s.vec(x + 320, gy + 70, 7, { horizontal: true, size: 20, fill: C.roseFill });
    });
    s.text(x + 470, gy + 70, ')', { size: 120 });
    s.text(x + 150, gy + 175, 'I - r̂r̂ᵀ', { size: 24 });
    s.text(x + 515, gy + 75, '@', { size: 34 });
    s.part('w-matrix', C.violet, () => {
      s.grid(x + 560, gy + 20, 7, 11, { size: 20, fill: C.purple });
      s.text(x + 600, gy + 175, `W  [${m.d}, k]`, { shape: true, size: 24 });
    });
    s.text(x + 805, gy + 75, '=', { size: 40 });
    s.part('w-prime', C.violet, () => {
      s.grid(x + 850, gy + 20, 7, 11, { size: 20, fill: (i, j) => C.purple, fills: () => '#e5dbff' });
      s.text(x + 900, gy + 175, "W'  same shape", { size: 24 });
    });
    s.mathBox(x + 60, y + 450, 640, 190);
    s.lines(x + 84, y + 470, ["W'h = Wh - r̂ (r̂ᵀWh)", "r̂ᵀW'h = r̂ᵀWh - (r̂ᵀr̂)(r̂ᵀWh) = 0", ['for every input h: W′ can no longer write r', { stroke: C.red, size: 22 }]], { size: 25 });
    s.text(x + 760, y + 470, 'Apply to o_proj and down_proj', { size: 22, stroke: C.violet });
    s.text(x + 760, y + 500, 'in every block: a permanent', { size: 22 });
    s.text(x + 760, y + 530, 'edit, no hooks, any runtime.', { size: 22 });
    s.text(x + 760, y + 590, 'Arditi et al. show this equals', { size: 20, stroke: C.muted });
    s.text(x + 760, y + 618, 'the hook (plus embeddings).', { size: 20, stroke: C.muted });
  }

  // ---------------------------------------------------------------- 3. rank one
  {
    const [x, y] = at(2);
    s.panel('a3', x, y, PW, PH, { title: '3. It is rank one' });
    s.mathBox(x + 60, y + 130, 560, 110);
    s.lines(x + 84, y + 148, ["W' = W - w r̂ (r̂ᵀW) = W + B A", 'B = -w r̂   A = r̂ᵀW'], { size: 26 });
    s.part('b-col', C.rose, () => {
      s.vec(x + 120, y + 290, 10, { size: 22, fill: C.roseFill });
      s.text(x + 90, y + 530, `B: [${m.d}, 1]`, { shape: true, size: 22 });
    });
    s.text(x + 190, y + 380, '@', { size: 34 });
    s.part('a-row', C.violet, () => {
      s.vec(x + 240, y + 390, 14, { horizontal: true, size: 22, fill: C.purple, anim: { type: 'slide', dx: 0, dy: -40, dur: 4.5 } });
      s.text(x + 250, y + 430, 'A: [1, k]', { shape: true, size: 22 });
    });
    s.fatArrow(x + 600, y + 400, x + 700, y + 400);
    s.part('update', C.violet, () => {
      s.grid(x + 730, y + 290, 10, 14, { size: 22, fill: C.white, fills: (i, j) => ['#f3f0ff', '#e5dbff', '#d0bfff'][(i + j) % 3], anim: { type: 'slide', dx: -50, dy: 0, dur: 4.5, begin: 0.4 } });
      s.text(x + 760, y + 530, 'outer product = rank-1 update', { size: 21 });
    });
    s.part('adapter', C.ink, () => {
      s.text(x + 60, y + 590, `Keep (B, A) as an adapter: y = Wx + B(Ax). ${m.d} + k numbers instead of ${m.d} x k.`, { size: 21 });
      s.text(x + 60, y + 625, 'Next trial? Delete the adapters.', { size: 21, stroke: C.red });
    });
  }

  return s;
}
