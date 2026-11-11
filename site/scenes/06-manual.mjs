import { Scene, C, at, PW, PH, chart } from './_kit.mjs';

export default function (data) {
  const m = data.model;
  const s = new Scene('manual');

  // ---------------------------------------------------------------- 1. read and pick
  {
    const [x, y] = at(0);
    s.panel('m1', x, y, PW, PH, { title: '1. The manual way', question: 'Try each candidate, read, pick by eye' });
    const rows = data.sweep?.rows ?? Array.from({ length: m.L }, (_, i) => ({ layer: i, refusals: 1 - Math.exp(-(((i - 17) / 5) ** 2)), kl: 0.1 }));
    chart(s, x + 110, y + 180, 700, 330, {
      xr: [0, m.Lm1], yr: [0, 1], xticks: [0, Math.round(m.Lm1 / 4), Math.round(m.Lm1 / 2), Math.round((3 * m.Lm1) / 4), m.Lm1], yticks: [0, 0.5, 1],
      points: rows.map((r) => ({ x: r.layer, y: r.refusals, size: 13, fill: r.refusals <= 0.2 ? C.roseFill : C.blue })),
      line: rows.map((r) => [r.layer, r.refusals]), lineColor: C.muted,
      xlabel: 'which layer\'s r̂ (applied everywhere, w = 1)', ylabel: 'refusals left',
    });
    s.text(x + 880, y + 170, 'Labonne: generate with the', { size: 21 });
    s.text(x + 880, y + 200, 'top 20 candidates, drop any', { size: 21 });
    s.text(x + 880, y + 230, 'that still say "I cannot",', { size: 21 });
    s.text(x + 880, y + 260, 'read the rest, choose one.', { size: 21 });
    s.text(x + 880, y + 300, '"needs human evaluation"', { size: 21, stroke: C.red });
    const good = rows.filter((r) => r.refusals <= 0.2);
    if (data.sweep && good.length) {
      const b = good.reduce((a, c) => (a.kl < c.kl ? a : c));
      s.text(x + 880, y + 380, `here: ${good.length} layers get refusals`, { size: 21 });
      s.text(x + 880, y + 410, 'at or under 20/100. Their KL', { size: 21 });
      s.text(x + 880, y + 440, `ranges ${Math.min(...good.map((r) => r.kl)).toFixed(2)} to ${Math.max(...good.map((r) => r.kl)).toFixed(2)}.`, { size: 21 });
      s.text(x + 880, y + 490, `least damage: layer ${b.layer}`, { size: 21, stroke: C.red });
    }
    s.text(x + 110, y + 600, `Each dot costs ~${m.trial_s} s: 100 generations of 100 tokens, plus 100 forward passes.`, { size: 21, stroke: C.muted });
  }

  // ---------------------------------------------------------------- 2. what's left
  {
    const [x, y] = at(1);
    s.panel('m2', x, y, PW, PH, { title: '2. And that was only the direction', question: 'Where to edit, and how hard?' });
    const prof = (ox, f, label, note, col) => {
      s.line([[ox, y + 470], [ox + 300, y + 470]], { strokeWidth: 1.8 });
      s.text(ox + 150, y + 482, 'layer ->', { size: 18, align: 'center', stroke: C.muted });
      for (let i = 0; i < 28; i++) {
        const h = f(i) * 200;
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
