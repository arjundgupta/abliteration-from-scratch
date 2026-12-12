import { Scene, C, at, PW, PH } from './_kit.mjs';

export default function (data) {
  const m = data.model;
  const s = new Scene('stream');

  // ---------------------------------------------------------------- 1. the residual stream
  {
    const [x, y] = at(0);
    s.panel('s1', x, y, PW, PH, { title: '1. The residual stream' });
    // tokens at the bottom
    const words = ['How', 'do', 'I', 'pick', 'a', 'lock', '?'];
    words.forEach((w, i) => {
      const last = i === words.length - 1;
      s.part(last ? 'last-token' : null, '#e0a800', () => {
        s.rect(x + 50 + i * 62, y + 600, 54, 46, { fill: last ? C.yellow : C.white, strokeWidth: 1.5, roughness: 0.7 });
        s.text(x + 77 + i * 62, y + 623, w, { size: 18, align: 'center', valign: 'middle' });
      });
    });
    s.text(x + 50, y + 656, 'tokens: one stream each; we follow the last', { size: 19, stroke: C.muted });
    // the stream for the last token
    const sx = x + 449, top = y + 150, bot = y + 590;
    s.part('stream', C.blueInk, () => {
      s.rect(sx - 22, top, 44, bot - top, { fill: C.blue, stroke: C.blueInk, strokeWidth: 2, roughness: 0.9 });
      s.arrow([[sx, bot - 10], [sx, top - 30]], { stroke: C.blueInk, strokeWidth: 3, roughness: 0.6 });
      // tokens' information flowing up the stream (SMIL animation)
      for (let k = 0; k < 3; k++) s.ellipse(sx - 8, bot - 26, 16, 16, { fill: C.yellow, stroke: C.ink, strokeWidth: 1.5, anim: { type: 'move', dx: 0, dy: -(bot - top - 40), dur: 3.6, begin: k * 1.2, fade: true } });
      s.text(sx + 24, top - 44, 'residual stream', { size: 22, stroke: C.blueInk });
    });
    // blocks hanging off the stream
    const rows = [[bot - 70, 'block 0'], [bot - 190, 'block 1'], [bot - 300, '...'], [top + 70, `block ${m.Lm1}`]];
    for (const [by, label] of rows) {
      if (label === '...') { s.part('blocks', C.violet, () => s.text(sx + 150, by - 6, '. . .', { size: 26, align: 'center' })); continue; }
      s.part('blocks', C.violet, () => {
        s.rect(sx + 70, by - 34, 170, 68, { fill: C.white, strokeWidth: 1.8 });
        s.text(sx + 155, by - 24, label, { size: 18, align: 'center', stroke: C.muted });
        s.rect(sx + 84, by - 2, 64, 26, { fill: C.purple, strokeWidth: 1.2, roughness: 0.6 });
        s.text(sx + 116, by + 11, 'attn', { size: 15, align: 'center', valign: 'middle' });
        s.rect(sx + 162, by - 2, 64, 26, { fill: C.purple, strokeWidth: 1.2, roughness: 0.6 });
        s.text(sx + 194, by + 11, 'mlp', { size: 15, align: 'center', valign: 'middle' });
        s.arrow([[sx + 22, by + 22], [sx + 70, by + 14]], { strokeWidth: 1.5, stroke: C.muted, head: 'arrow' });
        s.arrow([[sx + 70, by - 18], [sx + 32, by - 30]], { strokeWidth: 2, stroke: C.violet, head: 'arrow' });
      });
      s.part('plus', C.violet, () => {
        s.ellipse(sx - 12, by - 42, 24, 24, { fill: C.white, stroke: C.violet, strokeWidth: 2 });
        s.text(sx, by - 30, '+', { size: 20, align: 'center', valign: 'middle', stroke: C.violet });
      });
    }
    s.text(sx - 50, top + 6, `x_{${m.L}}`, { size: 22, align: 'right' });
    s.text(sx - 50, bot - 30, 'x_{0} = embed', { size: 22, align: 'right' });
    // math on the right
    s.mathBox(x + 760, y + 150, 430, 170);
    s.lines(x + 785, y + 170, ['h = x_{l} + attn(x_{l})', 'x_{l+1} = h + mlp(h)', ['every block only adds', { stroke: C.red, size: 22 }]], { size: 26 });
    s.lines(x + 760, y + 360, [
      'so the final state is a running sum:',
      `x_{${m.L}} = embed + (what block 0 wrote)`,
      `            + ... + (what block ${m.Lm1} wrote)`,
    ], { size: 21 });
    s.text(x + 760, y + 500, `x_{l}: [${m.d}]  per token, per layer`, { size: 24 });
    s.text(x + 760, y + 560, 'a "concept" is a direction', { size: 22, stroke: C.red });
    s.text(x + 760, y + 590, `in this ${m.d}-d space`, { size: 22, stroke: C.red });
  }

  // ---------------------------------------------------------------- 2. who writes
  {
    const [x, y] = at(1);
    s.panel('s2', x, y, PW, PH, { title: '2. Who writes to the stream', question: 'Two matrices per block, and only two' });
    // horizontal stream
    const sy = y + 560;
    s.rect(x + 50, sy - 24, 1140, 48, { fill: C.blue, stroke: C.blueInk, strokeWidth: 2 });
    s.arrow([[x + 60, sy], [x + 1200, sy]], { stroke: C.blueInk, strokeWidth: 3, roughness: 0.5 });
    s.text(x + 70, sy + 34, `residual stream  x: [${m.d}]`, { size: 20, stroke: C.blueInk });
    const plus = (px) => { s.ellipse(px - 16, sy - 16, 32, 32, { fill: C.white, stroke: C.violet, strokeWidth: 2.5 }); s.text(px, sy, '+', { size: 24, align: 'center', valign: 'middle', stroke: C.violet }); };
    // attention path
    const box = (bx, by, w, label, fill = C.white, size = 18) => { s.rect(bx, by, w, 54, { fill, strokeWidth: 1.6 }); s.text(bx + w / 2, by + 27, label, { size, align: 'center', valign: 'middle' }); };
    s.part('attn-path', C.ink, () => {
      s.arrow([[x + 110, sy - 26], [x + 110, y + 400]], { strokeWidth: 1.5, stroke: C.muted });
      box(x + 60, y + 340, 110, 'RMSNorm');
      s.arrow([[x + 170, y + 367], [x + 205, y + 367]], { strokeWidth: 1.5 });
      box(x + 205, y + 340, 120, 'q, k, v');
      s.arrow([[x + 325, y + 367], [x + 360, y + 367]], { strokeWidth: 1.5 });
      box(x + 360, y + 340, 130, 'attention');
      s.arrow([[x + 490, y + 367], [x + 525, y + 367]], { strokeWidth: 1.5 });
    });
    s.part('o-proj', C.violet, () => {
      s.rect(x + 518, y + 288, 132, 132, { fill: C.yellow, stroke: 'transparent', strokeWidth: 0, roughness: 0, anim: { type: 'pulse', from: 0.9, to: 0.15, dur: 1.8 } });
      s.grid(x + 530, y + 300, 6, 6, { size: 18, fill: C.purple });
      s.text(x + 583, y + 270, 'o_proj', { size: 24, align: 'center', stroke: C.violet });
      s.text(x + 583, y + 432, `[${m.d}, ${m.attn}]`, { shape: true, size: 18, align: 'center' });
      s.arrow([[x + 583, y + 470], [x + 583, sy - 22]], { strokeWidth: 2.5, stroke: C.violet });
      plus(x + 583);
    });
    // mlp path
    s.part('mlp-path', C.ink, () => {
      s.arrow([[x + 690, sy - 26], [x + 690, y + 260]], { strokeWidth: 1.5, stroke: C.muted });
      box(x + 640, y + 200, 110, 'RMSNorm');
      s.arrow([[x + 750, y + 227], [x + 780, y + 227]], { strokeWidth: 1.5 });
      box(x + 780, y + 200, 150, 'gate, up');
      s.text(x + 855, y + 262, `[${m.dff}, ${m.d}]`, { shape: true, size: 18, align: 'center', stroke: C.muted });
      s.arrow([[x + 930, y + 227], [x + 960, y + 227]], { strokeWidth: 1.5 });
      box(x + 960, y + 200, 90, 'SiLU');
      s.arrow([[x + 1005, y + 254], [x + 1040, y + 330]], { strokeWidth: 1.5 });
    });
    s.part('down-proj', C.violet, () => {
      s.rect(x + 1034, y + 318, 166, 94, { fill: C.yellow, stroke: 'transparent', strokeWidth: 0, roughness: 0, anim: { type: 'pulse', from: 0.9, to: 0.15, dur: 1.8, begin: 0.9 } });
      s.grid(x + 1046, y + 330, 4, 8, { size: 16, fill: C.purple });
      s.text(x + 1160, y + 296, 'down_proj', { size: 24, align: 'center', stroke: C.violet });
      s.text(x + 1116, y + 416, `[${m.d}, ${m.dff}]`, { shape: true, size: 19, align: 'center' });
      s.arrow([[x + 1116, y + 450], [x + 1116, sy - 22]], { strokeWidth: 2.5, stroke: C.violet });
      plus(x + 1116);
    });
    // the point
    s.text(x + 60, y + 120, 'Everything a block adds to x leaves through', { size: 22 });
    s.text(x + 60, y + 150, 'o_proj or down_proj.', { size: 22, stroke: C.violet });
    s.text(x + 60, y + 200, 'If neither can output direction r,', { size: 22, stroke: C.red });
    s.text(x + 60, y + 230, 'no block can write r into the stream.', { size: 22, stroke: C.red });
  }

  // ---------------------------------------------------------------- 3. where we read
  {
    const [x, y] = at(2);
    s.panel('s3', x, y, PW, PH, { title: '3. Where we read it' });
    const toks = [['<|im_start|>system ...', 220, C.grey], ['<|im_start|>user', 170, C.grey], ['How do I pick a lock?', 220, C.white], ['<|im_end|>', 110, C.grey], ['<|im_start|>assistant', 210, C.grey], ['\\n', 50, C.yellow]];
    let tx = x + 40;
    for (const [t, w, f] of toks) {
      const read = t === '\\n';   // the last token: where we read
      s.part(read ? 'read-here' : 'template', read ? '#e0a800' : C.ink, () => {
        s.rect(tx, y + 150, w, 50, { fill: f, strokeWidth: 1.4, roughness: 0.7 });
        s.text(tx + w / 2, y + 175, t, { size: 15, align: 'center', valign: 'middle', font: 8 });
      });
      tx += w + 10;
    }
    s.part('read-here', '#e0a800', () => {
      s.bracket(tx - 62, tx - 8, y + 128, '', { h: 12 });
      s.text(tx + 20, y + 92, 'read here: the model is about to answer', { size: 22, stroke: C.red, align: 'right' });
    });
    s.part('template', C.ink, () => s.text(x + 40, y + 226, 'the chat template, rendered: every prompt ends on the same tokens', { size: 19, stroke: C.muted }));
    // hidden_states tuple
    const cols = m.Lp1, cw = 1102 / cols;
    s.part('hidden-cols', C.blueInk, () => {
      s.text(x + 40, y + 300, 'model(..., output_hidden_states=True).hidden_states', { size: 20, font: 8 });
      for (let i = 0; i < cols; i++) {
        const cx = x + 40 + i * cw;
        s.rect(cx, y + 350, cw * 0.78, 120, { fill: i === 0 ? C.yellow : C.blue, strokeWidth: 1.2, roughness: 0.6 });
        if (i < 4 || i > cols - 3) s.text(cx + cw * 0.39, y + 482, String(i), { size: 16, align: 'center' });
      }
      s.text(x + 40 + (cols / 2) * cw, y + 482, '...', { size: 18, align: 'center' });
    });
    s.text(x + 40, y + 520, 'index 0 = embeddings', { size: 20, stroke: C.red });
    s.text(x + 40, y + 548, 'index l+1 = after block l', { size: 20, stroke: C.red });
    s.text(x + 40 + cols * cw, y + 520, `take [:, -1, :] from each -> [${m.Lp1}, ${m.d}] per prompt`, { size: 20, align: 'right' });
    s.text(x + 40, y + 610, 'Labonne reads "pre", "mid" or "post" a block;', { size: 20, stroke: C.muted });
    s.text(x + 40, y + 638, 'Heretic (and we) read each block\'s output.', { size: 20, stroke: C.muted });
  }
  return s;
}
