<img src="assets/icon.svg" width="64" height="64" alt="">

# Heretic, from scratch

An illustrated, technical walkthrough of [Heretic](https://github.com/p-e-w/heretic)'s abliteration
pipeline, rebuilt from scratch, including a hand-written multi-objective TPE optimizer, and compared
against the real thing.

```
code/   heretic-mini: ~700 lines of Python (directions, ablation, scoring, search space, TPE, loop)
site/   the blog: one long page, kuant.space/pi-style split screen, Excalidraw scenes + interactive figures
PLAN.md the plan the post was written from
```

## Read the post

```sh
cd site
npm install
npm run dev          # builds to site/dist and serves http://localhost:8642
```

`site/dist/` is a static site: deploy it anywhere. `.github/workflows/pages.yml` publishes it to
GitHub Pages on pushes to `main` once Pages is enabled (source: GitHub Actions) in the repo settings.

## Reproduce the numbers

```sh
cd code
python3 -m venv .venv && .venv/bin/pip install -e . optuna
python3 -m venv ~/.venvs/heretic21 && ~/.venvs/heretic21/bin/pip install torch heretic-llm==2.1.0
experiments/run_all.sh                         # ~2.5 h on an M5 MacBook (Qwen2.5-1.5B-Instruct)
MODEL=Qwen/Qwen3-4B-Instruct-2507 experiments/run_all.sh   # e.g. on a Lambda GPU
experiments/run_ara.sh                         # Heretic 2.1 defaults (ARA): ~90 s/trial on the M5
experiments/run_capability.sh                  # ARC-Easy + GSM8K subsets for the chosen edits (~40 min)
.venv/bin/python experiments/export_site.py    # copy results into site/data/
```

`run_all.sh` runs, in order: the per-layer sweep, heretic-mini with our TPE, Heretic 2.1
(Abliteration modifier, plain settings), heretic-mini with Optuna's TPE, and the figure data
(`experiments/viz.py`). `run_ara.sh` adds Heretic's default ARA modifier for comparison.

## How the site is built

- `site/content/*.md`: the text. `@chapter` / `@step` lines split it into steps. Each step names the
  scene shown on the left (`scene=canvas:<name>` or `scene=widget:<name>`) and what to focus on.
- `site/scenes/*.mjs`: the hand-drawn scenes (Style B). They are built from real Excalidraw
  elements, saved to `site/excalidraw/*.excalidraw` (open them at excalidraw.com), and rendered to SVG
  with rough.js using Excalidraw's own options and fonts.
- `site/src/widgets/*.js`: the interactive figures (Style A), drawing from `site/data/*.json`.
- `site/build/build.mjs`: markdown + KaTeX + highlight.js, scenes to SVG, assets to `dist/`.

## License

Code: AGPL-3.0-or-later (like Heretic). Text and drawings: CC BY 4.0.
