<img src="assets/icon.svg" width="64" height="64" alt="">

# Heretic, from scratch

An illustrated, technical walkthrough of [Heretic](https://github.com/p-e-w/heretic)'s abliteration
pipeline, rebuilt from scratch, including a hand-written multi-objective TPE optimizer, and compared
against the real thing.

```
code/   heretic-mini: ~700 lines of Python, ~530 without comments and blank lines (directions, ablation, scoring, search space, TPE, loop)
site/   the blog: one long page, kuant.space/pi-style split screen, Excalidraw scenes + interactive figures
PLAN.md the plan the post was written from
```

## Read the post

```sh
cd site
npm install
npm run dev          # builds to site/dist and serves http://localhost:8642
```

`site/dist/` is a static site: deploy it anywhere. `.github/workflows/pages.yml` can publish it to
GitHub Pages: enable Pages (source: GitHub Actions) in the repo settings, then run the workflow by hand.

## Reproduce the numbers

The published numbers are from Qwen3-4B-Instruct-2507 on Lambda GPUs.

```sh
cd code
python3 -m venv .venv && .venv/bin/pip install torch torchvision && .venv/bin/pip install -e . optuna heretic-llm==2.1.0
.venv/bin/python experiments/sweep.py Qwen/Qwen3-4B-Instruct-2507 runs/sweep.json   # layer sweep (~7 min on an A100)
experiments/run_parallel.sh        # 4-GPU box: our TPE, Optuna TPE, Heretic Abliteration, Heretic ARA in parallel,
                                   # then figure data and the capability check (~25 min on 4xH100)
experiments/run_remote.sh          # or: the same pipeline sequentially on one GPU
.venv/bin/python experiments/export_site.py    # copy results into site/data/
.venv/bin/python experiments/seeds.py          # seed spread (needs runs/{tpe,optuna}_s{1,2}.jsonl)
```

With `MODEL=Qwen/Qwen2.5-1.5B-Instruct`, `experiments/run_all.sh` runs the development pipeline locally (about 6 h on an M5 MacBook); those logs are kept in `code/runs/qwen2.5-1.5b/`.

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
