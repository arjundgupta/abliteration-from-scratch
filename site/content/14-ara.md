@chapter ara "Beyond directions: ARA" number=14 chip="Heretic 2" tone=weight short="ARA"

@step r1 scene=canvas:ara focus=r1

## Capture inputs and outputs

@@q What does ARA use instead of a direction?

Heretic 2.0's default is not abliteration. **Arbitrary-Rank Ablation (ARA)**, developed by Heretic's author over most of 2026, drops the refusal direction entirely.

::: drawing
The same writer matrices as before, but now we keep their inputs and outputs instead of a direction.
:::

Instead it hooks every writer matrix (the same `o_proj` and `down_proj`), runs the 400 + 400 prompts once, and records each matrix's input and output at the last token. That gives, for each of the {{m.writers}} matrices, a small dataset of how it behaves on good and bad prompts.

@@code site/src/widgets/ara.js::at:const mul = (W, x)+1 | ara.js · outputs of one matrix

@@note heretic:src/heretic/model.py::def:Model.get_module_io | Heretic records each writer's input and output at the last token with forward hooks.

@step r2 scene=canvas:ara focus=r2

## A loss for each matrix

@@q What does ARA optimize for each matrix?

Then each matrix gets its own optimization problem. Learn a rank-50 update $W + BA$ (with row norms preserved, as in MPOA) that:

::: drawing
The red dot travels from the old bad outputs into the good cluster, and a little past it (the $\lambda$ term).
:::

$$
\mathcal{L} = \alpha\,\overline{\lVert y'_{\text{good}} - y_{\text{good}} \rVert^2} \;+\; \beta\,\Big[\operatorname{knn}(y'_{\text{bad}},\, y_{\text{good}}) - \lambda\,\operatorname{knn}(y'_{\text{bad}},\, y_{\text{bad}})\Big]
$$

keeps outputs on good prompts unchanged; pulls outputs on bad prompts towards their $k$ nearest *good* outputs; and with $\lambda > 0$ pushes them away from where they used to be, an overcorrection that the PR describes as overcoming "more complex refusal mechanisms".

It is solved with L-BFGS, 5 outer steps of up to 20 iterations each. The author reports that the objective is close to convex near the original matrix and converges in 2–3 iterations.

::: heretic ara.py:125
[`ara_loss`](https://github.com/p-e-w/heretic/blob/4f89482c0d63f2552a582215939910f9f45a3e5f/src/heretic/modifiers/ara.py#L125) and the L-BFGS loop at [line 365](https://github.com/p-e-w/heretic/blob/4f89482c0d63f2552a582215939910f9f45a3e5f/src/heretic/modifiers/ara.py#L365). The motivation is in [PR #211](https://github.com/p-e-w/heretic/pull/211); a preprint is announced but not yet out.
:::

@@code site/src/widgets/ara.js::at:export function araLoss | ara.js · the ARA objective, in 2-D

@step ara-toy scene=widget:ara

## Try it: ARA on one matrix

@@q What do ARA's four knobs actually do?

The same objective, small enough to watch. Two clusters of inputs (good and bad) go through one small writer matrix: three input coordinates, two outputs. The third input coordinate is a feature that only the bad prompts carry, as real module inputs do. On the left you see the original outputs (faint) and the outputs of the matrix the loss settles on (solid). The fit runs live in your browser every time you move a slider: plain gradient descent from the original matrix, where Heretic uses L-BFGS on a rank-50 update with row norms preserved.

- **α** keeps the good outputs where they were. Set it to 0 and the whole space is free to move.
- **β** scales the steering of bad outputs; **k** is how many good neighbours each bad output is pulled toward.
- **λ** is the overcorrection: above 0, bad outputs are also pushed away from where they used to be, so they overshoot past the good cluster.

These four sliders are exactly the knobs Heretic's TPE searches for ARA (plus the layer range). In other words, in this figure you are the outer optimizer.

@@code site/src/widgets/ara.js::at:function knnMean+8 | ara.js · distance to the k nearest neighbours, and its gradient

@@note heretic:src/heretic/modifiers/ara.py::def:mean_distances_to_knn | Heretic's version of the same helper, batched with `torch.cdist` and `topk`.

@step r3 scene=canvas:ara focus=r3

## Two optimizers, nested

@@q How do the two optimizers fit together?

The loss has knobs: which layers to touch, $\alpha$, $\beta$, $\lambda$, $k$. Those are what TPE now searches: six parameters instead of ten, with the same refusal and KL scores.

::: drawing
Amber is the outer TPE loop; lavender is the inner L-BFGS fit, one per matrix.
:::

So Heretic 2 is a **bilevel** optimizer: TPE on the outside choosing how to pose {{m.writers}} small problems, L-BFGS on the inside solving them. Everything in this post up to the TPE chapter is replaced; the TPE chapter and everything after it stays exactly the same.

In our comparison on {{m.short}} it was the only method that really worked: 0/100 refusals at KL 0.48, 6/100 at KL 0.023, where directional ablation never got below 40/100. It costs 1.7× as much per trial. It is easy to see why it became the default.

@@code site/src/widgets/ara.js::at:export function fit | ara.js · the inner fit (gradient descent here)

@@note heretic:src/heretic/modifiers/ara.py::at:optimizer = LBFGS( | Heretic's inner loop: L-BFGS with a strong-Wolfe line search on the LoRA factors.

