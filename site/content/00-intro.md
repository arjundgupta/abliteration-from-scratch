@chapter intro "Heretic, from scratch" short="Intro"

@step title scene=widget:hero kind=title

<p class="byline">Arjun Gupta · November 2026 · ~35 min</p>

# Heretic, from scratch

@@q What is all that search for?

<p class="lede">Abliteration is one line of linear algebra. Heretic spends a hundred Bayesian-optimization trials deciding where to apply it. I rebuilt the whole thing, optimizer included, to find out why.</p>

<p class="links"><a href="https://github.com/p-e-w/heretic">Heretic</a><a href="https://arxiv.org/abs/2406.11717">Arditi et al. 2024</a><a href="https://huggingface.co/blog/mlabonne/abliteration">Labonne 2024</a><a href="code/">Code for this post</a></p>

In 2024, Arditi et al. showed that refusal in chat models is mediated by a single direction in the residual stream: subtract it, and the model stops saying no. That makes "uncensoring" a model sound like one line of linear algebra, and in a sense it is:

```python
W -= w * torch.outer(r, r) @ W
```

Yet [Heretic](https://github.com/p-e-w/heretic), the most widely used tool for doing exactly this, runs a hundred trials of multi-objective Bayesian optimization before it will hand you a model. What is all that search for?

To find out, I rebuilt it from scratch: about 700 lines of Python, including a hand-written Tree-structured Parzen Estimator. Then I ran it against the real thing.

::: note How to read this page
The drawing on the left follows the text. Use the arrow keys or the buttons below to step, drag the drawing to pan, and pinch or ctrl-scroll to zoom. Small numbered pills like this one^[Sidenotes, in the spirit of the margin notes in Thinking Machines' posts. Tap to open, tap to close.] open sidenotes.
:::

@@note heretic:src/heretic/main.py::def:run | Heretic's whole pipeline starts here: `heretic <model>` loads the model, sets up the scorers and modifier, and runs the Optuna study. At v2.1, `main.py` alone is about 1,600 lines; heretic-mini is ~700 lines in total.

@step goal scene=widget:hero state=final

## Goal

@@q What will we have built by the end?

By the end we will have a tool that takes a model name and returns a menu of edited models, each a different trade-off between *refusing less* and *changing less*. The plot on the left is that menu for one real run.

Concretely, we build, in order:

1. **Activations**: read the residual stream of 800 prompts.
2. **The refusal direction**: a difference of two means, one per layer.
3. **Ablation**: remove that direction from the weights, as a rank-1 adapter.
4. **Scores**: count refusals, and measure damage with KL divergence.
5. **A search space**: ten knobs that say where, and how hard, to ablate.
6. **TPE**: a multi-objective, multivariate Tree-structured Parzen Estimator.
7. **The loop**: ask, edit, score, tell; then hand a human the Pareto front.

Every number on this page comes from **{{m.short}}** (Heretic's own README example) on {{m.hw}}: about {{m.trial_s}} seconds per trial. I developed everything on Qwen2.5-1.5B-Instruct on a MacBook first; its results appear at the end as a second check. `experiments/run_remote.sh` reproduces every number.

@@code code/src/heretic_mini/run.py::at:def main()+14 | run.py · the command line

@@note heretic:src/heretic/config.py::at:n_trials: | Heretic's budget lives in its settings: `n_trials` (100) and `n_startup_trials` (30), the same numbers this post uses.

@step lineage scene=canvas:lineage focus=l1

## Context

@@q How did we get from one direction to an optimizer?

Abliteration has had three ideas, each removing a human decision. Arditi et al. found the direction. Labonne turned it into a recipe and later noticed that the edit should vary by layer. Heretic (Weidmann, November 2025) replaced every remaining choice with an optimizer. Its version 2, released this month, defaults to a method that doesn't use a direction at all.

### What we keep, what we drop

| | heretic-mini (this post) | Heretic 1.0 | Heretic 2.1 |
|---|---|---|---|
| Edit | directional ablation | directional ablation | **ARA** (default), ablation, MPOA |
| Reset between trials | remove rank-1 hooks | reload the model | zero LoRA adapters |
| Optimizer | **our own TPE** (or Optuna) | Optuna ≥ 4.5 | Optuna 5.0 |
| Objectives | refusals, KL | refusals, KL | any scorer plugins |
| Architectures | Llama/Qwen-style | dense | dense, MoE, hybrid, multimodal |
| Lines of Python | ~700 | ~1,200 | ~7,400 |

We rebuild Heretic's *classic* path, the one most people mean by "Heretic": plain directional ablation, Heretic's exact search space, and a TPE optimizer we write ourselves. ARA gets its own chapter at the end.

@@code code/pyproject.toml | the whole project: four dependencies

@@note heretic:src/heretic/modifier.py::def:Modifier | Heretic 2 turned the edit into a plugin interface: every method (abliteration, ARA) implements `suggest_parameters`, `modify_model` and `reset_model`.

