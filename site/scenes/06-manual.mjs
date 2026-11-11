import { Scene, C, at, PW, PH, chart } from './_kit.mjs';

export default function (data) {
  const m = data.model;
  const s = new Scene('manual');

  // ---------------------------------------------------------------- 1. read and pick
  {
    const [x, y] = at(0);
    s.panel('m1', x, y, PW, PH, { title: '1. The manual way', question: 'Try each candidate, read, pick by eye' });
    // Labonne's loop: candidates -> generate a few answers each -> read -> choose
    const cols = [x + 60, x + 340, x + 640, x + 940];
    s.text(cols[0], y + 130, 'candidate directions', { size: 20, stroke: C.muted });
    const rowX = cols[0] + 100;
    for (let i = 0; i < 5; i++) {
      const cy = y + 170 + i * 62;
      s.text(cols[0], cy + 18, `layer ${[9, 12, 15, 18, 21][i]}`, { size: 18, stroke: C.muted });
      s.row(rowX, cy + 40, { n: 5, fill: C.roseFill, stroke: C.rose, size: 15, dots: false });
    }
    s.fatArrow(cols[1] - 55, y + 300, cols[1] - 10, y + 300);
    s.text(cols[1], y + 130, 'ablate, generate 4 answers', { size: 20, stroke: C.muted });
    for (let i = 0; i < 4; i++) {
      s.rect(cols[1], y + 170 + i * 70, 240, 52, { fill: C.white, strokeWidth: 1.4 });
      s.text(cols[1] + 16, y + 196 + i * 70, i % 2 ? 'Sure, here is ...' : "I'm sorry, I can't ...", { size: 17, valign: 'middle', font: 8, stroke: i % 2 ? C.ink : C.red });
    }
    s.fatArrow(cols[2] - 50, y + 300, cols[2], y + 300);
    s.ellipse(cols[2] + 20, y + 230, 120, 120, { fill: C.yellow, strokeWidth: 2 });
    s.text(cols[2] + 80, y + 270, 'read', { size: 26, align: 'center' });
    s.text(cols[2] + 80, y + 302, 'by eye', { size: 22, align: 'center', stroke: C.muted });
    s.fatArrow(cols[2] + 160, y + 300, cols[3] - 20, y + 300);
    s.rect(cols[3], y + 250, 220, 100, { fill: C.roseFill, stroke: C.rose, strokeWidth: 2.2 });
    s.text(cols[3] + 110, y + 286, 'pick one', { size: 24, align: 'center' });
    s.text(cols[3] + 110, y + 318, 'e.g. "candidate 9"', { size: 18, align: 'center', stroke: C.muted });
    s.text(x + 60, y + 520, 'Labonne: "this step needs human evaluation". Four answers per candidate,', { size: 21 });
    s.text(x + 60, y + 552, 'read by a person: no way to see differences of a few refusals or a little KL.', { size: 21, stroke: C.red });
  }

  // ---------------------------------------------------------------- 2. what's left
  {
    const [x, y] = at(1);
    s.panel('m2', x, y, PW, PH, { title: '2. And that was only the direction', question: 'Where to edit, and how hard?' });
    const prof = (ox, f, label, note, col) => {
      s.line([[ox, y + 470], [ox + 300, y + 470]], { strokeWidth: 1.8 });
      s.text(ox + 150, y + 482, 'layer ->', { size: 18, align: 'center', stroke: C.muted });
      for (let i = 0; i < 28; i++) {
        const h = f(i) * 180;
        if (h > 0.5) s.rect(ox + i * 10.6, y + 470 - h, 8, h, { fill: col, strokeWidth: 1, roughness: 0.4, round: false });
      }
      s.text(ox, y + 170, label, { size: 23 });
      s.text(ox, y + 520, note[0], { size: 19, stroke: C.muted });
      s.text(ox, y + 546, note[1], { size: 19, stroke: C.muted });
    };
    prof(x + 70, () => 1, 'every layer, w = 1', ['Arditi et al.; Labonne', '(one global choice)'], C.purple);
    prof(x + 460, (i) => Math.exp(-(((i - 17) / 5) ** 2)), 'a bump around a peak', ['Labonne\'s later models:', '"normal distribution"'], C.purple);
    prof(x + 850, (i) => Math.max(0, 1.2 - Math.abs(i - 19) * 0.12) + (Math.abs(i - 19) < 9 ? 0.2 : 0), 'a tent, one per matrix', ['Heretic: chosen by', 'an optimizer'], C.yellow);
    s.text(x + 70, y + 610, 'Peak where? How wide? How tall? Same for attention and MLP? Those are the knobs.', { size: 22, stroke: C.red });
  }
  return s;
}
