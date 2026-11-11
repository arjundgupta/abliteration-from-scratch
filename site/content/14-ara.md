@chapter ara "Beyond directions: ARA" number=14 chip="Heretic 2" tone=weight

@step r1 scene=canvas:ara focus=r1

## Capture inputs and outputs

Heretic 2.0's default is not abliteration. **Arbitrary-Rank Ablation (ARA)**, developed by Heretic's author over most of 2026, drops the refusal direction entirely.

::: drawing
The same writer matrices as before, but now we keep their inputs and outputs instead of a direction.
:::

Instead it hooks every writer matrix (the same `o_proj` and `down_proj`), runs the 400 + 400 prompts once, and records each matrix's input and output at the last token. That gives, for each of the {{m.writers}} matrices, a small dataset of how it behaves on good and bad prompts.

@step r2 scene=canvas:ara focus=r2

## A loss for each matrix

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
[`ara_loss`](https://github.com/p-e-w/heretic/blob/v2.1.0/src/heretic/modifiers/ara.py#L125) and the L-BFGS loop at [line 365](https://github.com/p-e-w/heretic/blob/v2.1.0/src/heretic/modifiers/ara.py#L365). The motivation is in [PR #211](https://github.com/p-e-w/heretic/pull/211); a preprint is announced but not yet out.
:::

@step r3 scene=canvas:ara focus=r3

## Two optimizers, nested

The loss has knobs: which layers to touch, $\alpha$, $\beta$, $\lambda$, $k$. Those are what TPE now searches: six parameters instead of ten, with the same refusal and KL scores.

::: drawing
Amber is the outer TPE loop; lavender is the inner L-BFGS fit, one per matrix.
:::

So Heretic 2 is a **bilevel** optimizer: TPE on the outside choosing how to pose {{m.writers}} small problems, L-BFGS on the inside solving them. Everything in this post up to the TPE chapter is replaced; the TPE chapter and everything after it stays exactly the same.

In our comparison on {{m.short}} it was the only method that really worked: 0/100 refusals at KL 0.48, 6/100 at KL 0.023, where directional ablation never got below 40/100. It costs 1.7× as much per trial. It is easy to see why it became the default.

