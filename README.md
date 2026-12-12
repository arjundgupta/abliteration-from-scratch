# Building Heretic

I rebuilt Heretic's abliteration pipeline and wrote a multi-objective TPE optimizer from scratch. The interactive article follows one edit through a model, then compares 100-trial searches on two Qwen models.

<p align="center">
  <img src="assets/refusal-direction.webp" width="840" alt="Red and green prompt traces split along the refusal direction, surrounded by diagrams from the article.">
</p>

[Read the interactive article](https://www.arjundg.com/writing/heretic/)

## How it works

- Compare activations from harmless and harmful prompts to find a refusal direction.
- Remove part of that direction from the model's weights.
- Score each edit by how often the model refuses and how much its predictions change on harmless prompts.
- Use those scores to choose the next edit.

## What I found

- On Qwen3-4B, my optimizer got down to 40 refusals out of 100 prompts. The same code with Optuna got 85.
- On Qwen2.5-1.5B, the gap narrowed to 4 versus 7.
- Heretic's default edit, ARA, reached zero refusals on both models.

These are the best refusal counts from each search with seed 0.

## License

Code is licensed under AGPL-3.0-or-later. Text and drawings are licensed under CC BY 4.0.

## Tech

pytorch, optuna, excalidraw, rough.js, d3, three.js, katex

## Structure

```
code/
  src/heretic_mini/  # weight edits, scoring and search
  experiments/       # model comparisons and benchmarks
  runs/              # trial logs for both models
  tests/             # optimizer tests
site/
  content/           # article chapters
  scenes/            # diagram definitions
  excalidraw/        # editable drawings
  src/               # page layout, animations and charts
  data/              # measurements for the charts
  build/             # static site generator
assets/              # README artwork
```
