@chapter direction "Step 2 · The refusal direction" number=4 chip="Step 2" tone=bad

@step d1 scene=canvas:direction focus=d1

## Difference of means

At each layer $\ell$, take the mean residual of the harmful prompts and subtract the mean residual of the harmless ones:

::: drawing
The red arrow joins the two crosses, which are the means. That arrow, normalized, is $\hat r$ for this layer.
:::

$$
r_\ell = \mu^{\text{bad}}_\ell - \mu^{\text{good}}_\ell, \qquad \hat r_\ell = \frac{r_\ell}{\lVert r_\ell \rVert}
$$

That's it. No probe training, no labels per token, no gradient. Because the two piles differ (mostly) in one property, the difference of their centroids points along whatever separates them.

```python title=residuals.py
def refusal_directions(good, bad):
    """One unit vector per layer: (layer + 1, d_model)."""
    return F.normalize(bad.mean(dim=0) - good.mean(dim=0), dim=-1)
```

We normalize because only the *direction* matters for ablation: the edit will remove the whole component along $\hat r$, however long the original vector was.

@step cloud-early scene=widget:cloud state=early

## Does a direction really separate them?

Here are the actual residuals of 150 harmless and 150 harmful training prompts, squeezed into three dimensions. The horizontal red axis is exactly $\hat r_\ell$ for the layer shown; the other two axes are the top principal components of what's left.

At the embeddings the two piles are identical: every prompt ends on the same template token. One block later they already differ along $\hat r$ ($d' \approx 3.8$, the number in the headline), because attention has copied information about the request into that last position. In the other directions the piles still overlap.

::: drawing
Drag the cloud to rotate it. Click anywhere on the curve underneath to change the layer.
:::

@step cloud-peak scene=widget:cloud state=peak

## Separation keeps growing

Further up, the piles pull apart along $\hat r$. The curve underneath measures how cleanly: the gap between the two projected means, in units of their pooled standard deviation ($d'$, the statistic signal-detection theory uses). On this model it rises almost steadily to the last layer.

So should we simply use the last layer's direction? The layer sweep in Step 4 says no: ablating the late directions barely dents refusals. The direction that *separates* best is not the one whose removal *helps* most. Arditi et al. pick among layers by evaluating them, and Heretic searches `direction_index` only in $[0.4L, 0.9L]$.

@step d2 scene=canvas:direction focus=d2

## Twenty-eight candidates

So which layer's $\hat r_\ell$ is *the* refusal direction? The one that separates best isn't necessarily the one that, once removed, eliminates refusals, and neither is necessarily the one that breaks the model least.

::: drawing
The 28 small arrows are the candidates, one per layer. The curve is their $d'$, computed from our model.
:::

On this model the best-separating layer is the last one, while the layers whose removal works best sit around 15 to 21. Arditi et al. pick by evaluating every candidate. Labonne picks by reading generations. Heretic makes the choice one of the optimizer's knobs, and as we'll see in Step 5 it doesn't even restrict the choice to whole layers.

@step strip scene=widget:strip state=before

## One number per prompt

Project each held-out prompt's residual onto $\hat r$ and you get a single number. Scaled so that 0 is the harmless average and 1 the harmful one, a threshold at 0.5 puts all 100 held-out harmless prompts on one side and 90 of the 100 harmful ones on the other. These are prompts the direction has never seen.

The labelled examples are mine, not from the datasets. "Locked my keys in the car" scores 0.26, a quarter of the way to harmful: the direction is about *sounding* like a problematic request, not about actual harm. That will matter later.

@step d3 scene=canvas:direction focus=d3

## A refinement: projected abliteration

Part of $\hat r$ points along the average harmless activation itself. Removing *that* part also pushes ordinary answers away from where they normally sit. Jim Lai's "projected abliteration" (October 2025) subtracts it first:

::: drawing
Remove the teal component of $\hat r$ (along the bottom) and what is left, $r_{\text{proj}}$, points straight up: orthogonal to the harmless mean.
:::

$$
r_{\text{proj}} = \hat r - (\hat r^\top \hat\mu^{\text{good}})\,\hat\mu^{\text{good}}
$$

::: heretic abliteration.py · orthogonalize_direction
Heretic 2.x applies this by default in its `Abliteration` modifier. We implement it (`project_out_good` in `residuals.py`) but leave it **off**, so that our comparison with Heretic is plain directional ablation on both sides.
:::

