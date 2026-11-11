// The walkthrough runtime: the reader on the right drives the stage on the left.
// Canvas scenes (hand-drawn, Style B) get a camera; widget scenes (Style A) get a state.

const manifest = JSON.parse(document.getElementById('manifest').textContent);
const { steps, chapters, scenes } = manifest;
const $ = (id) => document.getElementById(id);
const reader = $('reader'), stage = $('stage');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const blocks = [...document.querySelectorAll('.reading-block')];
const chapterById = Object.fromEntries(chapters.map((c) => [c.id, c]));
let index = -1;

// ---------------------------------------------------------------- shared context for widgets
const dataCache = {};
const ctx = {
  reduced,
  loadData: (name) => (dataCache[name] ??= fetch(`data/${name}.json`).then((r) => r.json())),
  colors: {
    good: '#089870', bad: '#ec402c', resid: '#0084e4', weight: '#6d4ad9', opt: '#fccc50', optInk: '#a86d00',
    ink: '#1a1a1a', secondary: '#5c5c58', faint: '#8d8c86', rule: '#e3e1dc', paper: '#fbfbfa', soft: '#f3f2ee',
  },
};

// ---------------------------------------------------------------- canvas layer (camera over an SVG)
const easeOut = (k) => 1 - (1 - k) ** 4;

class CanvasLayer {
  constructor(el, name) {
    this.el = el;
    this.name = name;
    this.meta = scenes[name];
    const [mx, my, w, h] = this.meta.viewBox;
    this.vb = { mx, my, w, h };
    el.innerHTML = `<div class="viewport"><div class="world"></div></div><div class="loading">Drawing…</div><div class="pan-hint" hidden>Drag sideways to see the whole panel ↔</div>`;
    this.hint = el.querySelector('.pan-hint');
    this.viewport = el.querySelector('.viewport');
    this.world = el.querySelector('.world');
    Object.assign(this.world.style, { width: `${w}px`, height: `${h}px` });
    this.camera = { x: 0, y: 0, scale: 1 };
    this.focus = 'all';
    this.detached = false;
    this.ready = this.load();
    this.bindGestures();
  }

  async load() {
    const text = await fetch(this.meta.src).then((r) => r.text());
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    const src = doc.documentElement;
    const NS = 'http://www.w3.org/2000/svg';
    const vb = src.getAttribute('viewBox');
    const art = document.createElementNS(NS, 'svg');
    art.setAttribute('viewBox', vb);
    art.setAttribute('class', 'artwork');
    art.setAttribute('aria-hidden', 'true');
    const defs = document.createElementNS(NS, 'defs');
    const g = document.createElementNS(NS, 'g');
    g.id = `scene-${this.name}`;
    for (const child of [...src.childNodes]) g.append(document.importNode(child, true));
    defs.append(g);
    const use = document.createElementNS(NS, 'use');
    use.setAttribute('href', `#scene-${this.name}`);
    art.append(defs, use);
    this.lifted = document.createElement('div');
    this.lifted.className = 'lifted';
    const ls = document.createElementNS(NS, 'svg');
    ls.setAttribute('preserveAspectRatio', 'none');
    ls.append(use.cloneNode());
    this.lifted.append(ls);
    this.liftedSvg = ls;
    this.world.append(art, this.lifted);
    if (reduced.matches) { art.pauseAnimations?.(); ls.pauseAnimations?.(); }
    this.el.querySelector('.loading').remove();
  }

  bounds(focus) {
    const { mx, my, w, h } = this.vb;
    if (!focus || focus === 'all') return [mx, my, w, h];
    if (/^-?\d/.test(focus)) return focus.split(',').map(Number);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const id of focus.split('+')) {
      const p = this.meta.panels[id];
      if (!p) continue;
      x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0] + p[2]); y1 = Math.max(y1, p[1] + p[3]);
    }
    if (!isFinite(x0)) return [mx, my, w, h];
    const pad = 22;
    return [x0 - pad, y0 - pad, x1 - x0 + 2 * pad, y1 - y0 + 2 * pad];
  }

  paint() {
    const { x, y, scale } = this.camera;
    this.world.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  }

  setCamera(next, animate) {
    cancelAnimationFrame(this.anim);
    if (!animate || reduced.matches) { this.camera = next; this.paint(); return; }
    const start = { ...this.camera }, dur = 560;
    let t0 = null;
    const tick = (t) => {
      if (t0 === null) t0 = t;
      const k = Math.max(0, Math.min(1, (t - t0) / dur)), e = easeOut(k);
      this.camera = { x: start.x + (next.x - start.x) * e, y: start.y + (next.y - start.y) * e, scale: start.scale + (next.scale - start.scale) * e };
      this.paint();
      if (k < 1) this.anim = requestAnimationFrame(tick);
    };
    this.anim = requestAnimationFrame(tick);
  }

  fit(animate = true, overview = false) {
    const vw = this.viewport.clientWidth, vh = this.viewport.clientHeight;
    if (!vw || !vh) return;
    const [bx, by, bw, bh] = this.bounds(overview ? 'all' : this.focus);
    const phone = vw < 520, top = phone ? 46 : 58, bottom = phone ? 40 : 46, pad = phone ? 12 : 30;
    let scale = Math.min((vw - 2 * pad) / bw, (vh - top - bottom - pad) / bh, 1.5);
    // Phones: a whole panel at the pane's width shrinks handwriting to ~6px. Fit the panel's height instead,
    // start at its left edge (title and question), and let the reader drag sideways for the rest.
    const pan = phone && !overview && this.focus !== 'all';
    if (pan) scale = Math.min((vh - top - bottom - pad) / bh, 0.62);
    const wide = pan && bw * scale > vw - 2 * pad;
    const x = wide ? pad - (bx - this.vb.mx) * scale : (vw - bw * scale) / 2 - (bx - this.vb.mx) * scale;
    const y = top + (vh - top - bottom - bh * scale) / 2 - (by - this.vb.my) * scale;
    this.hint.hidden = !wide;
    this.el.classList.toggle('pan-more', wide);
    this.setCamera({ x, y, scale }, animate);
    this.renderFocus(overview);
  }

  renderFocus(overview) {
    const focused = !overview && this.focus !== 'all' && this.lifted;
    this.world.classList.toggle('focused', !!focused);
    if (!this.lifted) return;
    const [bx, by, bw, bh] = this.bounds(this.focus);
    Object.assign(this.lifted.style, { left: `${bx - this.vb.mx}px`, top: `${by - this.vb.my}px`, width: `${bw}px`, height: `${bh}px` });
    this.liftedSvg.setAttribute('viewBox', `${bx} ${by} ${bw} ${bh}`);
  }

  async show(step, first) {
    await this.ready;
    this.focus = step.focus || 'all';
    this.detached = false;
    this.overview = false;
    this.fit(!first);
    updateZoomButton();
  }

  hide() {}

  toggleOverview() {
    this.overview = !(this.overview || this.detached);
    this.detached = false;
    this.fit(true, this.overview);
    updateZoomButton();
  }

  bindGestures() {
    const vp = this.viewport;
    let drag = null;
    vp.addEventListener('pointerdown', (e) => {
      drag = { x: e.clientX, y: e.clientY, cam: { ...this.camera } };
      vp.setPointerCapture(e.pointerId);
      vp.classList.add('dragging');
    });
    vp.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) this.detach();
      this.camera = { ...drag.cam, x: drag.cam.x + dx, y: drag.cam.y + dy };
      this.paint();
    });
    const end = () => { drag = null; vp.classList.remove('dragging'); };
    vp.addEventListener('pointerup', end);
    vp.addEventListener('pointercancel', end);
    vp.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.detach();
      if (e.ctrlKey || e.metaKey) {
        const r = vp.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
        const s0 = this.camera.scale, s1 = Math.min(3, Math.max(0.08, s0 * Math.exp(-e.deltaY * 0.01)));
        this.camera = { scale: s1, x: px - ((px - this.camera.x) * s1) / s0, y: py - ((py - this.camera.y) * s1) / s0 };
      } else {
        this.camera = { ...this.camera, x: this.camera.x - e.deltaX, y: this.camera.y - e.deltaY };
      }
      this.paint();
    }, { passive: false });
  }

  detach() {
    this.hint.hidden = true;
    this.el.classList.remove('pan-more');
    if (this.detached) return;
    this.detached = true;
    this.world.classList.remove('focused');
    updateZoomButton();
  }
}

// ---------------------------------------------------------------- widget layer
class WidgetLayer {
  constructor(el, name) {
    this.el = el;
    this.name = name;
    this.ready = import(`./widgets/${name}.js`).then((m) => m.default(el, ctx)).then((api) => { this.api = api || {}; });
  }
  async show(step) { await this.ready; this.api.update?.(step.state, step); }
  hide() { this.api?.pause?.(); }
}

// ---------------------------------------------------------------- scene switching
const layers = {};
function getLayer(scene) {
  if (!layers[scene]) {
    const el = document.createElement('div');
    el.className = 'scene-layer';
    stage.append(el);
    const [kind, name] = scene.split(':');
    layers[scene] = kind === 'canvas' ? new CanvasLayer(el, name) : new WidgetLayer(el, name);
  }
  return layers[scene];
}
let activeLayer = null;

function updateZoomButton() {
  const btn = $('zoom-out');
  const canvas = activeLayer instanceof CanvasLayer;
  btn.hidden = !canvas;
  if (canvas) btn.firstChild.textContent = activeLayer.overview || activeLayer.detached ? 'Back to this step ' : 'Whole drawing ';
}
$('zoom-out').addEventListener('click', () => activeLayer?.toggleOverview?.());

async function activate(i) {
  if (i === index || i < 0 || i >= steps.length) return;
  const first = index === -1;
  index = i;
  const step = steps[i];
  blocks.forEach((b, j) => b.classList.toggle('is-current', j === i));
  $('counter').textContent = `${String(i + 1).padStart(2, '0')} / ${steps.length}`;
  $('progress').style.width = `${((i + 1) / steps.length) * 100}%`;
  const ch = chapterById[step.chapter];
  $('nav-chapter').textContent = ch.number !== null ? `${String(ch.number).padStart(2, '0')} · ${ch.title}` : ch.title;
  $('hud-label').textContent = `Figure ${step.figure}${ch.number !== null ? ` · Chapter ${String(ch.number).padStart(2, '0')}` : ''}`;
  const cap = $('fig-caption');
  if (step.scene.startsWith('canvas:')) {
    const meta = scenes[step.scene.slice(7)];
    const info = meta.info?.[step.focus];
    const title = info ? info.title.replace(/^\d+\.\s*/, '') : 'The whole drawing';
    const sep = /[.?!]$/.test(title) ? ' ' : '. ';
    cap.innerHTML = `<b>Figure ${step.figure}.</b> ${title}${info?.question ? `${sep}<span>${info.question}</span>` : ''}`;
    cap.hidden = false;
  } else cap.hidden = true;
  for (const a of document.querySelectorAll('.contents-menu a')) {
    const target = steps.findIndex((s) => s.id === a.dataset.step);
    const nextCh = [...document.querySelectorAll('.contents-menu a')].map((x) => steps.findIndex((s) => s.id === x.dataset.step)).filter((t) => t > target)[0] ?? steps.length;
    a.toggleAttribute('aria-current', i >= target && i < nextCh);
  }
  for (const t of document.querySelectorAll('.chapter-tab')) {
    const on = t.dataset.chapter === step.chapter;
    if (on !== t.hasAttribute('aria-current')) { t.toggleAttribute('aria-current', on); if (on) t.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduced.matches ? 'auto' : 'smooth' }); }
  }
  if (!first) history.replaceState(null, '', `#${step.id}`);
  const layer = getLayer(step.scene);
  if (layer !== activeLayer) {
    activeLayer?.hide?.();
    activeLayer?.el.classList.remove('is-active');
    activeLayer = layer;
    layer.el.classList.add('is-active');
  }
  updateZoomButton();
  await layer.show(step, first);
  // warm up the next scene
  const nxt = steps[i + 1];
  if (nxt) getLayer(nxt.scene);
}

// ---------------------------------------------------------------- reading position
let jumpLock = 0;
function readingIndex() {
  const top = reader.getBoundingClientRect().top;
  const line = top + reader.clientHeight * 0.38;
  if (reader.scrollTop + reader.clientHeight >= reader.scrollHeight - 4) return blocks.length - 1;
  let cur = 0;
  for (let j = 0; j < blocks.length; j++) {
    // a chapter's first step starts at its chapter heading (go() scrolls there too), so short readers on
    // phones don't fall back to the previous step while the heading fills the top of the pane
    const prev = blocks[j].previousElementSibling, start = prev?.classList.contains('chapter-head') ? prev : blocks[j];
    if (start.getBoundingClientRect().top <= line) cur = j;
    else break;
  }
  return cur;
}
let frame = 0;
reader.addEventListener('scroll', () => {
  if (frame || Date.now() < jumpLock) return;
  frame = requestAnimationFrame(() => { frame = 0; activate(readingIndex()); });
}, { passive: true });

function go(i, smooth = true) {
  i = Math.max(0, Math.min(steps.length - 1, i));
  jumpLock = Date.now() + (smooth && !reduced.matches ? 900 : 60);
  const b = blocks[i];
  const head = b.previousElementSibling?.classList.contains('chapter-head') ? b.previousElementSibling : b;
  reader.scrollTo({ top: head.offsetTop - reader.offsetTop - 8, behavior: smooth && !reduced.matches ? 'smooth' : 'instant' });
  activate(i);
}

// ---------------------------------------------------------------- player
let playing = false, timer = 0;
function dwell(i) {
  const words = blocks[i].innerText.split(/\s+/).length;
  return Math.min(26, Math.max(7, words / 3.6)) * 1000;
}
function schedule() {
  clearTimeout(timer);
  if (!playing) return;
  timer = setTimeout(() => {
    if (index >= steps.length - 1) { setPlaying(false); return; }
    go(index + 1);
    schedule();
  }, dwell(index));
}
function setPlaying(p) {
  playing = p;
  $('play').textContent = p ? 'Pause' : 'Play';
  $('play').setAttribute('aria-pressed', String(p));
  schedule();
}
$('play').addEventListener('click', () => setPlaying(!playing));
$('prev').addEventListener('click', () => { go(index - 1); schedule(); });
$('next').addEventListener('click', () => { go(index + 1); schedule(); });
document.addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'ArrowRight' || e.key === 'j') { e.preventDefault(); go(index + 1); }
  if (e.key === 'ArrowLeft' || e.key === 'k') { e.preventDefault(); go(index - 1); }
  if (e.key === 'Escape') closeMenu();
});

// ---------------------------------------------------------------- contents menu
const menu = $('contents-menu'), menuBtn = $('contents-btn');
function closeMenu() { menu.hidden = true; menuBtn.setAttribute('aria-expanded', 'false'); }
menuBtn.addEventListener('click', () => {
  menu.hidden = !menu.hidden;
  menuBtn.setAttribute('aria-expanded', String(!menu.hidden));
});
menu.addEventListener('click', (e) => {
  const a = e.target.closest('a');
  if (!a) return;
  e.preventDefault();
  closeMenu();
  go(steps.findIndex((s) => s.id === a.dataset.step));
});
document.addEventListener('click', (e) => { if (!menu.hidden && !e.target.closest('.contents-menu, .contents-btn')) closeMenu(); });
document.getElementById('chapter-tabs').addEventListener('click', (e) => {
  const a = e.target.closest('a.chapter-tab');
  if (!a) return;
  e.preventDefault();
  go(steps.findIndex((s) => s.id === a.dataset.step));
});
reader.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const j = steps.findIndex((s) => s.id === a.getAttribute('href').slice(1));
  if (j >= 0) { e.preventDefault(); go(j); }
});

// ---------------------------------------------------------------- splitter + resize
const ws = $('workspace');
$('splitter').addEventListener('pointerdown', (e) => {
  const sp = e.currentTarget;
  sp.setPointerCapture(e.pointerId);
  const narrow = matchMedia('(max-width: 860px)').matches;
  const move = (ev) => {
    if (narrow) ws.style.setProperty('--split-y', `${Math.min(75, Math.max(25, (ev.clientY / window.innerHeight) * 100))}%`);
    else ws.style.setProperty('--split-x', `${Math.min(72, Math.max(34, (ev.clientX / window.innerWidth) * 100))}%`);
  };
  const up = () => { sp.removeEventListener('pointermove', move); sp.removeEventListener('pointerup', up); };
  sp.addEventListener('pointermove', move);
  sp.addEventListener('pointerup', up);
});
new ResizeObserver(() => {
  if (activeLayer instanceof CanvasLayer && !activeLayer.detached) activeLayer.fit(false, activeLayer.overview);
  activeLayer?.api?.resize?.();
}).observe(stage);

// ---------------------------------------------------------------- start
const start = Math.max(0, steps.findIndex((s) => `#${s.id}` === location.hash));
if (start > 0) requestAnimationFrame(() => go(start, false));
else activate(0);
if (new URLSearchParams(location.search).has('contents')) { menu.hidden = false; menuBtn.setAttribute('aria-expanded', 'true'); }
if (new URLSearchParams(location.search).has('selftest')) {
  const errors = [];
  addEventListener('error', (e) => errors.push(`${e.message} @ ${steps[index]?.id}`));
  addEventListener('unhandledrejection', (e) => errors.push(`${e.reason} @ ${steps[index]?.id}`));
  (async () => {
    for (let i = 0; i < steps.length; i++) {
      try { await activate(i); } catch (err) { errors.push(`${err} @ ${steps[i].id}`); }
      await new Promise((r) => setTimeout(r, 150));
    }
    document.body.dataset.selftest = JSON.stringify({ steps: steps.length, errors });
  })();
}

// Phones: a figure's controls can sit below the fold of its pane. Say so until the reader scrolls there.
const markMore = (w) => w.classList.toggle('more-below', w.scrollHeight > w.clientHeight + 8 && w.scrollTop + w.clientHeight < w.scrollHeight - 8);
document.addEventListener('scroll', (e) => { if (e.target.classList?.contains('widget')) markMore(e.target); }, true);
const markAllMore = () => document.querySelectorAll('.widget').forEach(markMore);
new ResizeObserver(markAllMore).observe(stage);
setInterval(markAllMore, 1500);  // widgets render asynchronously and re-render on interaction

// Code blocks that are wider than the column get a fade on the right edge, so it's clear they scroll.
const markOverflow = () => { for (const pre of document.querySelectorAll('figure.code pre')) pre.parentElement.classList.toggle('overflows', pre.scrollWidth > pre.clientWidth + 2 && pre.scrollLeft + pre.clientWidth < pre.scrollWidth - 2); };
document.addEventListener('scroll', (e) => { if (e.target.matches?.('figure.code pre')) markOverflow(); }, true);
new ResizeObserver(markOverflow).observe(reader);
document.fonts.ready.then(markOverflow);

