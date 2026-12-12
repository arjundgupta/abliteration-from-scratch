// Heretic, from scratch: the page code. Two columns that never move: the words on the left, what they describe on
// the right. build.mjs makes the blocks:
//   row    a passage (or a few) beside its figure; the figure stays beside the words while they scroll
//   run    passages about one chart: the chart is held mid-window, and the passage at the reading line drives it
//   stage  stops in one drawing: the drawing is held mid-window, each stop's words hold level with it, and the camera
//          moves to the next panel between stops
// The scroll position drives every build, crossfade and camera move. Nothing runs on a timer.

const $ = (id) => document.getElementById(id);
const manifest = JSON.parse($('manifest').textContent);
const scenes = manifest.scenes;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const H = () => window.innerHeight;
const MAXW = 860;           // a figure is at most this wide
const TALL = 0.86;          // and never taller than this share of the window
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

// ---------------------------------------------------------------- the charts' shared context
// (reduced: the widgets skip their own timed animations when it matches; on this page it always does, since the
// scroll drives every build)
const dataCache = {};
const ctx = {
  reduced: { matches: true, addEventListener() {} },
  loadData: (name) => (dataCache[name] ??= fetch(`data/${name}.json`).then((r) => r.json())),
};

// ---------------------------------------------------------------- drawings: a camera over one hand-drawn scene
const svgText = {};
const loadScene = (name) => (svgText[name] ??= fetch(scenes[name].src).then((r) => r.text()));
async function sceneSvg(name) {
  const doc = new DOMParser().parseFromString(await loadScene(name), 'image/svg+xml');
  return document.importNode(doc.documentElement, true);
}

class Drawing {
  constructor(frame, name, stops, { whole = false } = {}) {
    this.frame = frame;
    this.name = name;
    this.meta = scenes[name];
    this.stops = stops;
    this.whole = whole;   // the explore view: every panel at full strength
    const [mx, my, w, h] = this.meta.viewBox;
    this.vb = { mx, my, w, h };
    this.vp = document.createElement('div');
    this.vp.className = 'viewport';
    this.world = document.createElement('div');
    this.world.className = 'world';
    Object.assign(this.world.style, { width: `${w}px`, height: `${h}px` });
    this.vp.append(this.world);
    frame.prepend(this.vp);
    this.pos = 0;
    this.p = 0;
    this.cams = [];
    this.ready = sceneSvg(name).then((svg) => {
      svg.setAttribute('width', w);
      svg.setAttribute('height', h);
      svg.setAttribute('aria-hidden', 'true');
      this.world.append(svg);
      this.svg = svg;
      this.panels = Object.fromEntries([...svg.querySelectorAll(':scope > g[data-panel]')].map((g) => [g.dataset.panel, g]));
      this.anims = [...svg.querySelectorAll('[data-anim]')].map((el) => ({
        el, base: el.getAttribute('transform') ?? '', baseOp: el.getAttribute('opacity') ?? '1', panel: el.closest('[data-panel]')?.dataset.panel,
        type: el.dataset.anim, dx: +el.dataset.dx, dy: +el.dataset.dy, phase: +el.dataset.phase || 0, hold: +el.dataset.hold || 0, fade: !!el.dataset.fade,
      }));
      this.render();
    });
  }

  bounds(focus) {
    const { mx, my, w, h } = this.vb;
    const p = this.meta.panels[focus];
    if (!p) return [mx, my, w, h];
    const pad = 14;
    return [p[0] - pad, p[1] - pad, p[2] + 2 * pad, p[3] + 2 * pad];
  }

  /** The frame: W wide, as tall as the tallest stop at that width (at most maxH). Each stop is framed at the top. */
  size(W, maxH) {
    const fits = this.stops.map((f) => { const [, , bw, bh] = this.bounds(f); return Math.min(W / bw, maxH / bh); });
    const fh = Math.ceil(Math.max(...this.stops.map((f, i) => this.bounds(f)[3] * fits[i])));
    this.frame.style.height = `${fh}px`;
    this.W = W;
    this.FH = fh;
    // Stack just the stops used here. Scene sheets can have large gutters or
    // intervening panels that belong to a different chapter (e.g. k3 → k5).
    let top = 0;
    this.cams = this.stops.map((f, i) => {
      const [bx, by, bw, bh] = this.bounds(f), s = fits[i];
      const offset = top - (by - this.vb.my);
      const cam = { s, x: (W - bw * s) / 2 - (bx - this.vb.mx) * s, y: -top * s, offset };
      top += bh;
      return cam;
    });
    this.render();
    return fh;
  }

  /** pos: a stop index, fractional between stops; p: how far through the current stop's hold (0 to 1). */
  set(pos, p = 0) {
    if (pos === this.pos && p === this.p) return;
    this.pos = pos;
    this.p = p;
    this.render();
  }

  render() {
    if (!this.cams.length) return;
    const n = this.stops.length, i = clamp(Math.floor(this.pos), 0, n - 1), j = Math.min(i + 1, n - 1), t = ease(clamp(this.pos - i, 0, 1));
    const a = this.cams[i], b = this.cams[j];
    this.world.style.transform = `translate(${lerp(a.x, b.x, t).toFixed(2)}px, ${lerp(a.y, b.y, t).toFixed(2)}px) scale(${lerp(a.s, b.s, t).toFixed(5)})`;
    if (!this.panels) return;
    const fi = this.stops[i], fj = this.stops[j];
    for (const [id, g] of Object.entries(this.panels)) {
      const o = this.whole || fi === 'all' || (id === fi && id === fj) ? 1 : id === fi ? 1 - t * t : id === fj ? 1 - (1 - t) ** 2 : 0;
      if (o && fi !== 'all') g.setAttribute('transform', `translate(0 ${id === fi ? a.offset : b.offset})`);
      g.style.opacity = o;
      g.style.visibility = o > 0.001 ? '' : 'hidden';
    }
    // motion: a move or a slide in the current panel follows the scroll through its stop
    for (const m of this.anims) {
      const q = this.whole || reduceMotion.matches ? 1 : m.panel === fi ? this.p : m.panel === fj && t > 0 ? 0 : 1;
      let k, op = 1;
      if (m.type === 'slide') { k = 1 - ease(clamp((q - m.phase) / 0.35, 0, 1)); op = 1 - k; }
      else {
        const u = m.phase ? (q + m.phase) % 1 : q;
        k = m.hold ? clamp(u / m.hold, 0, 1) : u;
        if (m.fade) op = clamp(Math.min(u / 0.15, (1 - u) / 0.15), 0, 1);
      }
      m.el.setAttribute('transform', `translate(${(m.dx * k).toFixed(1)} ${(m.dy * k).toFixed(1)}) ${m.base}`);
      m.el.setAttribute('opacity', (op * +m.baseOp).toFixed(3));
    }
  }

  /** A text mark is hovered: the part's strokes stay, the rest of the drawing stands back. */
  focusPart(id, fig) {
    if (!this.svg) return;
    fig.classList.toggle('dim', !!id);
    // the rest stands back to 14% of its own strength; the part keeps its own (a faint band stays faint)
    for (const el of this.svg.querySelectorAll('[data-panel] > g')) {
      el.style.opacity = !id || el.dataset.p === id ? '' : String(0.14 * +(el.getAttribute('opacity') ?? 1));
    }
  }
}

// ---------------------------------------------------------------- charts: a widget with a state
class Chart {
  constructor(frame, name, c = ctx) {
    this.name = name;
    this.state = undefined;
    // (the widget's root fills the frame: it is absolutely placed, so it can't be the frame itself)
    const root = document.createElement('div');
    frame.append(root);
    this.ready = import(`./widgets/${name}.js`).then((m) => m.default(root, c)).then((api) => { this.api = api || {}; });
  }
  set(state) {
    if (state === this.state) return;
    this.state = state;
    if (this.api) this.api.update?.(state);
    else this.ready.then(() => { if (this.state === state) this.api.update?.(state); });
  }
  resize() { this.api?.resize?.(); }
}
// the frame's height for each chart, as a share of its width (it includes the chart's own title and caption)
const ASPECT = { cloud: 0.84, strip: 0.76, interp: 0.8, toy: 0.8, scores: 0.74, sweep: 0.74, kernel: 0.92, tpe1d: 0.98, tpe2d: 0.92, fronts: 0.8, explorer: 0.95, ara: 0.98, results: 1.05, parity: 0.8, capability: 0.74, resultsSmall: 0.92 };

// ---------------------------------------------------------------- blocks
class Block {
  constructor(el) {
    this.el = el;
    this.type = el.dataset.type;
    this.kind = el.dataset.kind;
    this.name = el.dataset.name;
    this.words = el.querySelector('.words');
    this.pic = el.querySelector('.pic');
    this.fig = el.querySelector('.fig');
    this.frame = this.fig.querySelector('.frame');
    this.psgs = [...el.querySelectorAll('.psg')];
    this.beats = [...el.querySelectorAll('.beat')];
    this.stops = this.kind === 'canvas' ? JSON.parse(el.dataset.stops) : null;
    this.titles = [...this.fig.querySelectorAll('.fig-title > span')];
    this.caps = [...this.fig.querySelectorAll('.fig-cap > span')];
    this.cur = -1;
    this.view = null;
  }

  mount() {
    if (this.view) return;
    this.view = this.kind === 'canvas' ? new Drawing(this.frame, this.name, this.stops) : new Chart(this.frame, this.name);
    // (a block above the reader that lays out now would push the reader's words down; keepPlace holds them)
    keepPlace(() => this.layout());
    if (this.kind === 'widget' && this.type === 'row') this.view.set(this.psgs[0].dataset.state || undefined);
    this.update();
    // Deep links can land mid-replay before the chart's data arrives.
    if (this.type === 'run') this.view.ready.then(() => this.update());
  }

  /** A swapping title or caption keeps the height of its tallest version, so the held picture never changes size. */
  steady(list) {
    if (list.length < 2) return;
    const box = list[0].parentElement;
    box.style.minHeight = '';
    let mh = 0;
    const shown = list.findIndex((s) => !s.hidden);
    for (const s of list) { list.forEach((x) => { x.hidden = x !== s; }); mh = Math.max(mh, box.offsetHeight); }
    list.forEach((x, k) => { x.hidden = k !== shown; });
    box.style.minHeight = `${mh}px`;
  }

  layout() {
    const h = H();
    const W = Math.min(MAXW, this.pic.clientWidth);
    this.fig.style.width = `${W}px`;
    this.steady(this.titles);
    this.steady(this.caps);
    if (this.kind === 'canvas') {
      const extra = this.fig.offsetHeight - this.frame.offsetHeight;
      this.view.size(W, TALL * h - extra);
    } else {
      this.frame.style.height = `${Math.round(Math.min(TALL * h, W * (ASPECT[this.name] ?? 0.8)))}px`;
      this.view?.resize();
    }
    // (nothing below is cleared before it is measured: clearing a height for a moment makes the browser's scroll
    // anchoring move the page, and the reader with it)
    if (this.type === 'row') return;
    // held: the picture in the middle of the window
    const ph = this.pic.offsetHeight;
    const pinTop = Math.max(8, Math.round((h - ph) / 2));
    this.el.style.setProperty('--pin-top', `${pinTop}px`);
    this.pinTop = pinTop;
    this.ph = ph;
    if (this.type === 'stage') {
      // each stop's words hold level with the picture's top (the reading line) while the scroll goes through its
      // beat. Words taller than the window can't be held without hiding their end: those scroll past like a row's.
      this.T = this.R = pinTop;
      this.HOLD = Math.round(h * 0.45);
      this.el.style.setProperty('--hold-top', `${pinTop}px`);
      this.el.style.setProperty('--beat-gap', `${Math.round(h * 0.14)}px`);
      for (const b of this.beats) {
        // (a hold's own height doesn't depend on its beat's, so the beat keeps its height while the hold is measured)
        const hh = b.querySelector('.hold').offsetHeight, fits = hh <= h - pinTop - 32;
        b.classList.toggle('tall', !fits);
        b.style.height = fits ? `${hh + this.HOLD}px` : '';
      }
      // the picture lets go as the last stop's words leave
      const last = this.beats.at(-1), lastH = last.querySelector('.hold').offsetHeight;
      this.words.style.paddingBottom = `${Math.max(0, ph - lastH)}px`;
    } else {
      // run: the passages scroll past; the one whose top has reached the reading line drives the chart
      this.R = Math.round(clamp(h * 0.42, pinTop + 24, pinTop + ph * 0.6));
      this.el.style.setProperty('--psg-gap', `${Math.max(56, Math.round(h * 0.14))}px`);
      const last = this.psgs.at(-1);
      // and the last passage reaches the line (with a little room to read) before the chart lets go
      this.words.style.paddingBottom = `${Math.max(0, Math.round(pinTop + ph - this.R - last.offsetHeight + h * 0.12))}px`;
    }
    // the next block comes into view only as the held picture leaves
    this.el.style.marginBottom = `${Math.max(64, h - pinTop - ph)}px`;
  }

  near() {
    const r = this.el.getBoundingClientRect();
    return r.bottom > -H() && r.top < 2 * H();
  }

  show(list, k) { list.forEach((s, i) => { s.hidden = i !== k; }); }

  update() {
    if (!this.view) return;
    const h = H();
    if (this.type === 'stage') {
      // the camera arrives at a stop as its words come up to the reading line: it moves over the last D pixels of
      // their approach, so the picture is in place by the time the words are read
      const n = this.beats.length, R = this.R, D = Math.round(h * 0.3);
      let pos = 0;
      for (let i = 1; i < n; i++) {
        const y = this.beats[i].getBoundingClientRect().top, t = clamp((R + D - y) / D, 0, 1);
        if (t > 0) pos = i - 1 + t;
      }
      // (and how far the reader is through the current stop, for the drawing's own motion)
      const cur = this.beats[clamp(Math.floor(pos), 0, n - 1)].getBoundingClientRect();
      const p = clamp((R - cur.top) / Math.max(1, cur.height), 0, 1);
      const k = clamp(Math.round(pos), 0, n - 1);
      this.view.set(reduceMotion.matches ? k : pos, p);
      if (k !== this.cur) { this.cur = k; this.show(this.titles, k); this.show(this.caps, k); }
      return;
    }
    if (this.type === 'run') {
      let k = 0;
      for (let i = 0; i < this.psgs.length; i++) if (this.psgs[i].getBoundingClientRect().top <= this.R) k = i;
      if (k !== this.cur) {
        this.cur = k;
        this.psgs.forEach((s, i) => s.classList.toggle('on', i === k));
        this.view.set(this.psgs[k].dataset.state || undefined);
      }
      if (this.view.api?.progress) {
        const r = this.psgs[k].getBoundingClientRect();
        const lead = Math.round(h * 0.25);
        const end = k + 1 < this.psgs.length ? this.psgs[k + 1].getBoundingClientRect().top : r.bottom;
        const span = Math.max(1, end - r.top + lead);
        this.view.api.progress(clamp((this.R + lead - r.top) / span, 0, 1));
      }
      return;
    }
    // Drive a row by its text, since the sticky picture may sit still for
    // hundreds of pixels. Start when the dot is visible and finish before it leaves.
    if (this.kind === 'canvas') {
      const r = this.el.getBoundingClientRect();
      const lead = Math.min(this.frame.offsetHeight * .6, h * .4);
      this.view.set(0, clamp((h - lead - r.top) / (h + r.height - 2 * lead), 0, 1));
    }
  }
}

const blocks = [...document.querySelectorAll('.blk')].map((el) => new Block(el));
const byEl = new Map(blocks.map((b) => [b.el, b]));
const blockOf = (node) => byEl.get(node.closest('.blk'));

// mount a block's figure as it comes within a window of the screen
const io = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { byEl.get(e.target)?.mount(); io.unobserve(e.target); }
}, { rootMargin: '120% 0px 120% 0px' });
for (const b of blocks) io.observe(b.el);

// ---------------------------------------------------------------- the hero: the real run, replayed once on load
// (the one timed animation on the page, at the author's request; it shows the finished chart at once for readers who
// ask for reduced motion)
const hero = new Chart(document.querySelector('#hero .frame'), 'hero', { ...ctx, reduced: reduceMotion });
hero.set('play');
reduceMotion.addEventListener('change', () => {
  if (reduceMotion.matches) hero.set('final');
  layoutAll();
});

// ---------------------------------------------------------------- contents and floating controls
const secs = [...document.querySelectorAll('.sec')];
const tocLinks = new Map([...document.querySelectorAll('#toc a')].map((a) => [a.dataset.sec, a]));
let tocCur = null;
function contents() {
  const h = H();
  document.body.classList.toggle('reading', scrollY > h * 0.6);
  const hr = $('hero').getBoundingClientRect();
  document.body.classList.toggle('overhero', hr.bottom > 70 && hr.top < h);
  let cur = null;
  for (const s of secs) if (s.getBoundingClientRect().top <= h * 0.4) cur = s.dataset.sec;
  if (cur !== tocCur) {
    tocLinks.get(tocCur)?.classList.remove('on');
    tocLinks.get(cur)?.classList.add('on');
    tocCur = cur;
  }
}
const setToc = (open) => { document.body.classList.toggle('tocopen', open); $('tocpill').setAttribute('aria-expanded', String(open)); };
$('tocpill').addEventListener('click', () => setToc(!document.body.classList.contains('tocopen')));
$('totop').addEventListener('click', () => scrollTo({ top: 0, behavior: reduceMotion.matches ? 'instant' : 'smooth' }));
$('toc').addEventListener('click', () => setToc(false));
document.addEventListener('click', (e) => { if (document.body.classList.contains('tocopen') && !e.target.closest('#toc, #tocpill')) setToc(false); });

// ---------------------------------------------------------------- text marks: hover a named part, the drawing shows it
function mark(m, on) {
  const b = blockOf(m);
  m.classList.toggle('on', on);
  if (b?.view instanceof Drawing) b.view.focusPart(on ? m.dataset.part : null, b.fig);
}
document.addEventListener('pointerover', (e) => { const m = e.target.closest?.('.tm'); if (m && !m.contains(e.relatedTarget)) mark(m, true); });
document.addEventListener('pointerout', (e) => { const m = e.target.closest?.('.tm'); if (m && !m.contains(e.relatedTarget)) mark(m, false); });
document.addEventListener('focusin', (e) => { if (e.target.classList?.contains('tm')) mark(e.target, true); });
document.addEventListener('focusout', (e) => { if (e.target.classList?.contains('tm')) mark(e.target, false); });

// ---------------------------------------------------------------- explore: the whole drawing, full screen
const exView = $('explore'), exStage = exView.querySelector('.ex-stage');
let ex = null;
async function explore(b) {
  exStage.replaceChildren();
  exView.hidden = false;
  document.body.classList.add('exploring');
  const focus = b.stops[clamp(Math.round(b.view?.pos ?? 0), 0, b.stops.length - 1)];
  const d = new Drawing(exStage, b.name, [focus], { whole: true });
  ex = { d, cam: null };
  await d.ready;
  // open on this stop's panel, the rest of the drawing around it
  const W = exStage.clientWidth, Hh = exStage.clientHeight;
  const [bx, by, bw, bh] = d.bounds(focus);
  const s = Math.min((W - 80) / bw, (Hh - 80) / bh);
  ex.cam = { s, x: (W - bw * s) / 2 - (bx - d.vb.mx) * s, y: (Hh - bh * s) / 2 - (by - d.vb.my) * s };
  paintEx();
  exView.querySelector('.ex-close').focus();
}
function paintEx() { if (ex?.cam) ex.d.world.style.transform = `translate(${ex.cam.x}px, ${ex.cam.y}px) scale(${ex.cam.s})`; }
function closeExplore() { exView.hidden = true; document.body.classList.remove('exploring'); exStage.replaceChildren(); ex = null; }
document.addEventListener('click', (e) => { const btn = e.target.closest('.explore'); if (btn) { const b = blockOf(btn); if (b) explore(b); } });
exView.querySelector('.ex-close').addEventListener('click', closeExplore);
exView.addEventListener('click', (e) => { if (e.target === exView) closeExplore(); });
{
  let drag = null;
  exStage.addEventListener('pointerdown', (e) => { if (!ex?.cam) return; drag = { x: e.clientX, y: e.clientY, cam: { ...ex.cam } }; exStage.setPointerCapture(e.pointerId); exStage.classList.add('dragging'); });
  exStage.addEventListener('pointermove', (e) => { if (!drag) return; ex.cam = { ...drag.cam, x: drag.cam.x + e.clientX - drag.x, y: drag.cam.y + e.clientY - drag.y }; paintEx(); });
  const end = () => { drag = null; exStage.classList.remove('dragging'); };
  exStage.addEventListener('pointerup', end);
  exStage.addEventListener('pointercancel', end);
  exStage.addEventListener('wheel', (e) => {
    if (!ex?.cam) return;
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      const r = exStage.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
      const s0 = ex.cam.s, s1 = clamp(s0 * Math.exp(-e.deltaY * 0.01), 0.05, 3);
      ex.cam = { s: s1, x: px - ((px - ex.cam.x) * s1) / s0, y: py - ((py - ex.cam.y) * s1) / s0 };
    } else ex.cam = { ...ex.cam, x: ex.cam.x - e.deltaX, y: ex.cam.y - e.deltaY };
    paintEx();
  }, { passive: false });
}
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!exView.hidden) closeExplore();
  setToc(false);
});

// ---------------------------------------------------------------- scroll and resize
// where the reader is: the stop or passage at the reading line, and how far through it. A resize re-lays every block,
// and this puts the same words back at the line afterwards. (Beats and passages scroll normally; the held words inside
// a beat don't, so they can't mark a place.)
const places = [...document.querySelectorAll('.beat, .run .psg, .row .psg')];
const LINE = 0.42;
let readAt = null, resizing = false;
function remember() {
  if (resizing) return;
  const line = H() * LINE;
  // the place at the line, else the nearest one (a short passage can sit wholly above or below it)
  let best = null, bd = Infinity;
  for (const el of places) {
    const r = el.getBoundingClientRect();
    if (r.bottom < -H() || r.top > 2 * H()) continue;
    const d = r.top > line ? r.top - line : r.bottom < line ? line - r.bottom : 0;
    if (d < bd) { bd = d; best = { el, r }; }
    if (d === 0) break;
  }
  // (inside a passage, how far through it; inside a stop's beat, how far past its start, which is what holds its words
  // at the line and moves the camera)
  readAt = best && (bd === 0 && !best.el.classList.contains('beat') ? { el: best.el, f: (line - best.r.top) / Math.max(1, best.r.height) } : { el: best.el, off: line - best.r.top });
}
// where the noted place's top should be now
const placeTop = (a, r) => H() * LINE - (a.off ?? a.f * r.height);
let ticking = false;
function onScroll() {
  ticking = false;
  for (const b of blocks) if (b.view && b.near()) b.update();
  contents();
  remember();
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
// every re-layout (a resize, a figure arriving, the fonts or the maths loading) keeps the reader's words at the line
function keepPlace(fn) {
  // (a resize has already reflowed the words by now, so it keeps the place noted before it began)
  if (!resizing) remember();
  resizing = true;
  fn();
  if (readAt) {
    const r = readAt.el.getBoundingClientRect(), d = r.top - placeTop(readAt, r);
    if (Math.abs(d) > 1) scrollBy(0, d);
  }
  resizing = false;
}
function layoutAll() {
  keepPlace(() => { for (const b of blocks) if (b.view) b.layout(); });
  onScroll();
}
let rz = 0;
addEventListener('resize', () => { resizing = true; cancelAnimationFrame(rz); rz = requestAnimationFrame(layoutAll); });
// words and captions change height when the web fonts and the maths arrive: lay the blocks out again
{
  let pend = 0;
  const ro = new ResizeObserver(() => { cancelAnimationFrame(pend); pend = requestAnimationFrame(layoutAll); });
  for (const b of blocks) { ro.observe(b.words); ro.observe(b.fig); }
}
document.fonts?.ready.then(layoutAll);

// a link to a step lands where its words are read: a stop at its hold, a passage at the reading line
function goTo(id) {
  const el = document.getElementById(id);
  const b = el && blockOf(el);
  if (!b || !el.classList.contains('psg')) return false;
  // every block above is laid out first, so nothing above moves the words once they are in place
  b.mount(); // request the destination's assets before the offscreen figures
  for (const x of blocks) { if (x === b) break; x.mount(); }
  layoutAll();
  if (b.type === 'stage') {
    const i = b.psgs.indexOf(el);
    scrollTo(0, b.beats[i].getBoundingClientRect().top + scrollY - b.T + 2);
  } else if (b.type === 'run') {
    scrollTo(0, el.getBoundingClientRect().top + scrollY - b.R + 2);
  } else {
    scrollTo(0, b.el.getBoundingClientRect().top + scrollY - H() * 0.12);
  }
  resizing = false;
  remember();
  return true;
}
addEventListener('hashchange', () => goTo(location.hash.slice(1)));
if (location.hash && !location.hash.startsWith('#sec-')) requestAnimationFrame(() => goTo(location.hash.slice(1)));
onScroll();

// Code blocks that are wider than the column get a fade on the right edge, so it's clear they scroll.
const markOverflow = () => { for (const pre of document.querySelectorAll('figure.code pre')) pre.parentElement.classList.toggle('overflows', pre.scrollWidth > pre.clientWidth + 2 && pre.scrollLeft + pre.clientWidth < pre.scrollWidth - 2); };
document.addEventListener('scroll', (e) => { if (e.target.matches?.('figure.code pre')) markOverflow(); }, true);
document.fonts?.ready.then(markOverflow);

// ?selftest: scroll the whole page top to bottom, mounting every figure, and report errors.
if (new URLSearchParams(location.search).has('selftest')) {
  const errors = [];
  addEventListener('error', (e) => errors.push(`${e.message}`));
  addEventListener('unhandledrejection', (e) => errors.push(`${e.reason}`));
  (async () => {
    const pause = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let y = 0; y < document.documentElement.scrollHeight; y += Math.round(H() * 0.5)) {
      scrollTo(0, y);
      onScroll();
      await pause(60);
    }
    for (const b of blocks) { b.mount(); try { await b.view.ready; } catch (err) { errors.push(`${b.el.id} ${b.name}: ${err}`); } }
    document.body.dataset.selftest = JSON.stringify({ blocks: blocks.length, errors });
  })();
}
