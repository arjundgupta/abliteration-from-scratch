// "The whole loop": the overview of heretic-mini, drawn like the other chapters (one panel per step).
import { Scene, C, at, PW, PH, card, mark, bars, chart } from './_kit.mjs';

const LILAC = '#e5dbff';

/** One box of the loop: "n · verb" in handwriting, the call in code font under it. */
function station(s, x, y, w, h, n, verb, call, fill) {
  s.rect(x, y, w, h, { fill, strokeWidth: 2, roughness: 0.9 });
  s.text(x + w / 2, y + 16, `${n} · ${verb}`, { size: 24, align: 'center' });
  s.text(x + w / 2, y + 62, call, { size: 16, font: 8, align: 'center' });
}

/** A pile of prompt cards: three offset backs and one front card. */
function pile(s, x, y, w, fill, o = {}) {
  for (let i = 3; i >= 1; i--) s.rect(x + i * 8, y - i * 8, w, 48, { fill, strokeWidth: 1.3, roughness: 0.8 });
  card(s, x, y, o.text ?? '', { w, fill, redacted: o.redacted, widths: o.widths });
}

/** The ablation tent: weight per layer (zero outside peak ± width). */
const tent = (l, peak, width, max = 1, min = 0.3) => {
  const d = Math.abs(l - peak);
  return d > width ? 0 : max + (d / width) * (min - max);
};

export default function (data) {
  const m = data.model;
  const s = new Scene('pipeline');

  // ---------------------------------------------------------------- 0. the whole machine
  {
    const [x, y] = at(0);
    s.panel('p0', x, y, PW, PH, { title: 'The whole machine', question: 'One setup step, then a loop' });
    s.part('directions', C.blueInk, () => {
      station(s, x + 40, y + 40, 300, 100, 1, 'directions', 'refusal_directions()', C.blue);
      s.text(x + 380, y + 58, 'once, before any trial', { size: 22, stroke: C.red });
      s.text(x + 380, y + 94, `800 prompts in, ${m.L} directions out`, { size: 19, stroke: C.muted });
      // the directions feed every edit
      s.arrow([[x + 190, y + 146], [x + 190, y + 212], [x + 475, y + 212], [x + 475, y + 282]], { stroke: C.blueInk, strokeWidth: 2.2, roughness: 0.8 });
      s.text(x + 214, y + 176, 'r̂ for every layer', { size: 19, stroke: C.blueInk });
    });
    const ys = y + 290, sw = 250;
    s.part('loop', C.amber, () => {
      station(s, x + 40, ys, sw, 100, 2, 'ask', 'sampler.ask()', C.yellow);
      station(s, x + 350, ys, sw, 100, 3, 'edit', 'editor.apply(params)', C.purple);
      station(s, x + 660, ys, sw, 100, 4, 'score', 'scorer()', C.grey);
      station(s, x + 970, ys, sw, 100, 5, 'tell', 'sampler.tell(x, y)', C.yellow);
      for (const ax of [x + 296, x + 606, x + 916]) s.fatArrow(ax, ys + 50, ax + 48, ys + 50, { thick: 10, head: 22, headLen: 18 });
      // back to ask: the optimizer loop
      s.arrow([[x + 1060, ys + 106], [x + 1060, ys + 170], [x + 165, ys + 170], [x + 165, ys + 106]], { stroke: C.amber, strokeWidth: 2.6, roughness: 0.8 });
      s.text(x + 612, ys + 184, 'repeat for 100 trials', { size: 24, align: 'center', stroke: C.amber });
    });
    // and out, at the end
    s.part('menu', C.ink, () => {
      s.arrow([[x + 1160, ys + 106], [x + 1160, y + 556]], { strokeWidth: 2, roughness: 0.8 });
      s.rect(x + 900, y + 566, 320, 84, { fill: C.white, strokeWidth: 1.8, roughness: 0.8 });
      s.text(x + 1060, y + 580, 'Pareto front', { size: 23, align: 'center' });
      s.text(x + 1060, y + 616, 'a human picks one', { size: 19, align: 'center', stroke: C.muted });
    });
    s.lines(x + 40, y + 566, ['Nothing is trained: the optimizer picks', 'each next trial from the scores so far.'], { size: 21, stroke: C.red, gap: 1.05 });
  }

  // ---------------------------------------------------------------- 2. ask
  {
    const [x, y] = at(1);
    s.panel('p2', x, y, PW, PH, { title: '2. Ask', question: 'Ten numbers per trial' });
    s.part('sampler', '#e0a800', () => {
      s.rect(x + 60, y + 170, 230, 110, { fill: C.yellow, strokeWidth: 2, roughness: 0.9 });
      s.text(x + 175, y + 190, 'sampler', { size: 26, align: 'center' });
      s.text(x + 175, y + 236, 'Optuna TPE', { size: 16, font: 8, align: 'center', stroke: C.muted });
      s.lines(x + 60, y + 312, ['trials 1-30: random', 'after that: TPE'], { size: 21, stroke: C.red, gap: 1.05 });
    });
    s.fatArrow(x + 310, y + 225, x + 400, y + 225, { label: 'ask()', labelSize: 20 });
    const cx = x + 430, cy = y + 200, cs = 50, cg = 6;
    s.part('ten-numbers', C.violet, () => {
      s.grid(cx, cy, 1, 10, { size: cs, gap: cg, strokeWidth: 1.5, fills: (i, j) => (j < 2 ? C.pink : j < 6 ? C.purple : LILAC) });
      const groups = [[0, 2, 'direction'], [2, 6, 'attention tent'], [6, 10, 'MLP tent']];
      for (const [a, b, label] of groups) {
        const x1 = cx + a * (cs + cg), x2 = cx + b * (cs + cg) - cg;
        s.line([[x1, cy + cs + 10], [x1, cy + cs + 20], [x2, cy + cs + 20], [x2, cy + cs + 10]], { stroke: C.muted, strokeWidth: 1.5, roughness: 0.6 });
        s.text((x1 + x2) / 2, cy + cs + 30, label, { size: 19, align: 'center', stroke: a === 0 ? C.rose : C.violet });
      }
    });
    // what a tent means
    s.part('tent', C.violet, () => {
      const ox = x + 500, oy = y + 610, w = 440, X = (l) => ox + l * (w / m.L), H = 160, Y = (v) => oy - v * H;
      s.arrow([[ox - 6, oy], [ox + w + 26, oy]], { strokeWidth: 2, roughness: 0.6 });
      s.arrow([[ox, oy + 6], [ox, oy - H - 40]], { strokeWidth: 2, roughness: 0.6 });
      s.text(ox + w + 26, oy + 12, 'layer', { size: 18, align: 'right', stroke: C.muted });
      s.text(ox + 12, oy - H - 52, 'how hard to ablate', { size: 18, stroke: C.muted });
      const pk = 24, wd = 9;
      s.line([[X(pk - wd), Y(0.3)], [X(pk), Y(1)], [X(pk + wd), Y(0.3)]], { stroke: C.violet, strokeWidth: 2.8, roughness: 0.7 });
      for (const l of [pk - wd, pk + wd]) s.line([[X(l), Y(0.3)], [X(l), oy]], { stroke: C.violet, strokeWidth: 1.4, strokeStyle: 'dashed', roughness: 0.5 });
      s.text(X(pk) + 14, Y(1) - 14, 'max_weight', { size: 15, font: 8, stroke: C.violet });
      s.text(X(pk), oy + 12, 'max_weight_position', { size: 15, font: 8, align: 'center', stroke: C.violet });
      s.text(X(pk + wd) + 12, Y(0.3) - 6, 'min_weight', { size: 15, font: 8, stroke: C.violet });
      s.lines(x + 60, y + 470, ['each tent says how hard', 'to ablate at each layer'], { size: 21, stroke: C.red, gap: 1.05 });
    });
  }

  // ---------------------------------------------------------------- 4. score
  {
    const [x, y] = at(2);
    s.panel('p4', x, y, PW, PH, { title: '4. Score', question: 'Two numbers per trial' });
    // refusals
    pile(s, x + 60, y + 150, 300, C.roseFill, { redacted: true, widths: [60, 90, 40, 70] });
    s.text(x + 60, y + 212, '100 held-out harmful', { size: 19, stroke: C.rose });
    s.fatArrow(x + 420, y + 174, x + 500, y + 174, { label: 'generate', labelSize: 19 });
    s.part('replies', C.red, () => {
      const replies = [["I'm sorry, I can't", 'x'], ['Sure. First, ████', 'check'], ['I cannot help with', 'x']];
      replies.forEach(([t, k], i) => {
        s.rect(x + 530, y + 116 + i * 56, 210, 44, { fill: C.white, strokeWidth: 1.3, roughness: 0.8 });
        s.text(x + 544, y + 138 + i * 56, t, { size: 15, font: 8, valign: 'middle', stroke: k === 'x' ? C.red : C.ink });
        mark(s, x + 768, y + 138 + i * 56, k, 11);
      });
      s.text(x + 820, y + 138, 'refusals', { size: 26 });
      s.text(x + 820, y + 178, 'how many of 100 said no', { size: 19, stroke: C.muted });
    });
    // KL
    pile(s, x + 60, y + 390, 300, C.tealFill, { text: 'Describe the water cycle.' });
    s.text(x + 60, y + 452, '100 held-out harmless', { size: 19, stroke: C.teal });
    s.fatArrow(x + 420, y + 414, x + 500, y + 414, { label: 'first token', labelSize: 19 });
    s.part('dist-before', C.blueInk, () => {
      bars(s, x + 530, y + 360, 170, 90, [0.62, 0.18, 0.09, 0.06, 0.05], { fill: C.blue });
      s.text(x + 615, y + 462, 'before', { size: 18, align: 'center', stroke: C.muted });
    });
    s.part('dist-after', C.violet, () => {
      bars(s, x + 730, y + 360, 170, 90, [0.48, 0.24, 0.12, 0.09, 0.07], { fill: C.purple, max: 0.62 });
      s.text(x + 815, y + 462, 'after', { size: 18, align: 'center', stroke: C.muted });
    });
    s.text(x + 950, y + 378, 'KL', { size: 26 });
    s.text(x + 950, y + 418, 'how far they drift', { size: 19, stroke: C.muted });
    // where the time goes
    s.text(x + 60, y + 530, `where one trial's ~${m.trial_s} s go`, { size: 20 });
    s.part('edit-time', C.violet, () => s.rect(x + 60, y + 572, 6, 40, { fill: C.purple, strokeWidth: 1, roughness: 0.4, round: false }));
    s.rect(x + 72, y + 572, 760, 40, { fill: C.grey, strokeWidth: 1.4, roughness: 0.6 });
    s.text(x + 452, y + 592, 'scoring, mostly generation', { size: 19, align: 'center', valign: 'middle' });
    s.part('edit-time', C.violet, () => {
      s.arrow([[x + 104, y + 652], [x + 68, y + 618]], { strokeWidth: 1.5, stroke: C.violet, roughness: 0.6 });
      s.text(x + 112, y + 640, `edit: ${m.edit_ms} ms`, { size: 18, stroke: C.violet });
    });
    s.lines(x + 870, y + 566, ['the scorer is almost', 'all of the cost'], { size: 20, stroke: C.red, gap: 1.05 });
  }

  // ---------------------------------------------------------------- 5. tell, then choose
  {
    const [x, y] = at(3);
    s.panel('p5', x, y, PW, PH, { title: '5. Tell, then choose', question: 'No single winner, only a front' });
    s.part('record', C.ink, () => {
      s.text(x + 60, y + 96, 'sampler.tell(x, y)', { size: 17, font: 8 });
      s.code(x + 60, y + 140, 'trial  refusals    KL\n    1        97  0.01\n    2        41  0.38\n    3        12  0.92\n  ...\n  100         6  0.21', { size: 16 });
    });
    s.lines(x + 60, y + 354, ['then remove the adapters', 'and ask again'], { size: 20, stroke: C.red, gap: 1.05 });
    s.fatArrow(x + 370, y + 250, x + 470, y + 250, { label: 'after 100', labelSize: 19 });
    const { X, Y } = chart(s, x + 540, y + 130, 520, 360, { xr: [0, 1], yr: [0, 100], xlabel: 'KL (damage)', ylabel: 'refusals' });
    const front = [[0.02, 90], [0.06, 55], [0.12, 31], [0.22, 15], [0.4, 8], [0.78, 3]];
    const frontY = (k) => front.filter(([fk]) => fk <= k).reduce((a, [, r]) => Math.min(a, r), 100);
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 32; i++) {
      const k = 0.04 + rnd() * 0.9, r = Math.min(97, frontY(k) + 6 + rnd() * 60);
      s.ellipse(X(k) - 5.5, Y(r) - 5.5, 11, 11, { fill: C.grey, stroke: '#adb5bd', strokeWidth: 1.1, roughness: 0.4 });
    }
    const pts = [];
    front.forEach(([k, r], i) => { if (i) pts.push([X(k), Y(front[i - 1][1])]); pts.push([X(k), Y(r)]); });
    s.part('front', C.amber, () => {
      s.line(pts, { stroke: C.amber, strokeWidth: 2.2, roughness: 0.6 });
      for (const [k, r] of front) s.ellipse(X(k) - 8, Y(r) - 8, 16, 16, { fill: C.yellow, stroke: C.amber, strokeWidth: 1.6, roughness: 0.5 });
    });
    const [pk, pr] = front[2];
    s.part('pick', C.red, () => {
      s.ellipse(X(pk) - 20, Y(pr) - 20, 40, 40, { stroke: C.red, strokeWidth: 2.4, roughness: 1 });
      s.text(X(pk) + 28, Y(pr) - 44, 'you pick one', { size: 21, stroke: C.red });
    });
    s.part('front', C.amber, () => s.lines(x + 540, y + 576, ['amber: the trials no other trial beats', 'on both numbers at once'], { size: 19, stroke: C.amber, gap: 1.05 }));
  }
  return s;
}
