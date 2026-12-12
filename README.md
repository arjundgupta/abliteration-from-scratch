# Tree-Structured Parzen Estimation for Abliteration

I rebuilt [Heretic](https://github.com/p-e-w/heretic) to see how much of a chat model's refusal behavior I could change with a single direction in activation space. I wrote the multi-objective optimizer from scratch and compared it with Optuna on two Qwen models.

<p align="center">
  <img src="assets/refusal-direction.webp" width="840" alt="Red and green prompt traces split along the refusal direction, surrounded by diagrams from the article.">
</p>

[Read the interactive article](https://www.arjundg.com/writing/heretic/)

## The geometry of a refusal

At each layer, I saved the last token's activation for 400 harmless prompts and 400 harmful ones. I subtracted the harmless mean from the harmful mean and normalized the difference. This gives a unit vector $\hat r$ for that layer.

<p align="center">
  <img src="assets/cloud.gif" height="320" alt="Activations for 300 prompts at block 15 rotate to reveal the red refusal axis. Green and red dots represent harmless and harmful prompts.">
  <img src="assets/projection.gif" height="320" alt="As the red direction rotates, the blue vector shows what remains of the black vector after projection onto that direction is removed.">
</p>

The cloud shows 300 of those prompts at block 15. The groups look closer together as the red axis turns toward you. Most of their separation lies along that axis.

The clock shows the same idea in two dimensions. When the red hand lines up with the black vector, the blue vector shrinks to zero. A quarter turn later, the full vector survives.

For each attention or MLP output matrix $W$, the [edit](code/src/heretic_mini/edit.py) is

$$
W' = W - w\,\hat r(\hat r^\top W)
$$

At $w=1$, the layer writes nothing along $\hat r$. Above 1, that component flips sign. The correction is an outer product, so I can attach it as a rank-one adapter and remove it between trials without reloading the model.

## How the optimizer picks an edit

Each trial chooses ten parameters. One chooses between a shared direction and a separate direction per layer. A second picks the source layer for the shared direction. The other eight set the peak layer, height, width and minimum strength of two piecewise linear curves, one for attention and one for the MLP.

<p align="center">
  <img src="assets/search-loop.webp" width="804" alt="A flyover of the search loop, from choosing ten parameters to scoring the edit and updating the Pareto front.">
</p>

I count refusals on 100 held-out harmful prompts. On 100 harmless prompts, I measure how much the edit changes the first token's probability distribution using mean KL divergence. A low KL says little about the rest of the answer, so I also checked ARC-Easy and GSM8K.

After 30 random trials, my [Tree-structured Parzen Estimator](code/src/heretic_mini/tpe.py) picks the next 70 edits.

1. Rank trials by Pareto front. A trial dominates another if it improves one score without worsening the other. Keep the top 10%, breaking ties by how much new area each trial covers in the two-score plot.
2. Fit one density $\ell(x)$ to that group and another $g(x)$ to the rest. Each kernel covers all ten parameters together. This preserves pairings like a tall attention peak that only worked at one layer.
3. Draw 128 candidates from $\ell(x)$. Evaluate the one with the largest $\log \ell(x) - \log g(x)$ on the model. Feed its scores back into the next round.

## What the search missed

These are the fewest refusals out of 100 prompts in each [100-trial run](code/runs) with seed 0.

| Method | Qwen3-4B | Qwen2.5-1.5B |
| --- | ---: | ---: |
| My implementation | 40 | 4 |
| Same code with Optuna TPE | 85 | 7 |
| Heretic 2.1 directional ablation | 86 | 8 |
| Heretic 2.1 ARA, the default edit | 0 | 0 |

On Qwen3-4B, a simple [layer sweep](code/experiments/sweep.py) beat every directional search. Using block 15's direction at full strength across all layers gave just 11 refusals. The search could reproduce that edit only at the edge of several parameter ranges at once.

I repeated the sampler comparison with two more seeds. My best counts were 55 and 30, versus 60 and 66 for Optuna. Three seeds are too few to establish a reliable advantage. Next time, I'd seed the search with the manual baseline.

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

Code is licensed under AGPL-3.0-or-later. Text and drawings are licensed under CC BY 4.0.
