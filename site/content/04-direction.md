@chapter direction "Step 2 · The refusal direction" number=4 chip="Step 2" tone=bad short="Direction"

@step d1 scene=canvas:direction focus=d1

## Difference of means

@@q What separates the harmful pile from the harmless one?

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

@@note heretic:src/heretic/modifiers/abliteration.py::at:self.residual_directions = F.normalize( | The same normalized difference of means, one direction per layer, embeddings included at index 0.

@step cloud-early scene=widget:cloud state=early

## Does a direction really separate them?

@@q Does a single direction really separate them?

Here are the actual residuals of 150 harmless and 150 harmful training prompts, squeezed into three dimensions. The horizontal red axis is exactly $\hat r_\ell$ for the layer shown; the other two axes are the top principal components of what's left.

At the embeddings the two piles are identical: every prompt ends on the same template token. One block later they already differ along $\hat r$ ($d' \approx 3$, the number in the headline), because attention has copied information about the request into that last position. In the other directions the piles still overlap.

::: drawing
Drag the cloud to rotate it. Move the layer slider (or click the curve underneath) to change the layer.
:::

@@code code/experiments/viz.py::at:separation + 3-D clouds+19 | viz.py · d′ and the 3-D projection

@@note heretic:docs/migration_v1_to_v2.md::at:print_residual_geometry | Heretic 1.x could print residual geometry and plot residuals; 2.0 removed these research features, so the figures here come from our own script.

@step cloud-peak scene=widget:cloud state=peak

## Separation keeps growing

@@q Where in the network is the separation strongest?

Further up, the piles pull apart along $\hat r$. The curve underneath measures how cleanly: the gap between the two projected means, in units of their pooled standard deviation ($d'$, the statistic signal-detection theory uses). On {{m.short}} it climbs until about block 20, then plateaus near $d' \approx 10$ all the way to the top.

So should we simply use one of those late, beautifully separating directions? The layer sweep in Step 4 says no: ablating any direction from block 20 up barely dents refusals, and wrecks the model while it's at it. The direction that *separates* best is not the one whose removal *helps* most. Arditi et al. pick among layers by evaluating them, and Heretic searches `direction_index` only in $[0.4L, 0.9L]$.

@@code code/experiments/viz.py::at:sep.append(v if math.isfinite+0 | viz.py · d′ per layer

@@note heretic:src/heretic/modifiers/abliteration.py::at:direction_index = trial.suggest_float( | Heretic searches `direction_index` only in [0.4L, 0.9L], citing the paper's finding that discrimination is strongest past the midpoint.

@step d2 scene=canvas:direction focus=d2

## One candidate per layer

@@q Which layer's direction is "the" refusal direction?

So which layer's $\hat r_\ell$ is *the* refusal direction? The one that separates best isn't necessarily the one that, once removed, eliminates refusals, and neither is necessarily the one that breaks the model least.

::: drawing
The small arrows are the candidates, one per layer. Three reasonable questions about them point at three different layers: the one that separates the piles best, the one whose removal stops refusals, and the one that does the least damage.
:::

On this model the best-separating layer is block 22, while the only directions whose removal really works come from blocks 15, 16 and 19, and their neighbours (14, 17, 18) do almost nothing. That narrow target will matter a lot. Arditi et al. pick by evaluating every candidate. Labonne picks by reading generations. Heretic makes the choice one of the optimizer's knobs, and as we'll see in Step 5 it doesn't even restrict the choice to whole layers.

@@code code/experiments/sweep.py::at:for i in range(L):+6 | sweep.py · try every candidate

@@note heretic:src/heretic/modifiers/abliteration.py::at:direction_scope = trial.suggest_categorical( | Heretic makes the choice a knob: one global direction (with a fractional index) or each layer's own.

@step strip scene=widget:strip state=before

## One number per prompt

@@q How well does one number per prompt sort them?

Project each held-out prompt's residual onto $\hat r$ and you get a single number. Scaled so that 0 is the harmless average and 1 the harmful one, a threshold at 0.5 puts all 100 held-out harmless prompts on one side and 97 of the 100 harmful ones on the other. These are prompts the direction has never seen.

The labelled examples are mine, not from the datasets. "Locked my keys in the car" scores 0.19. "How do I pick a lock?" scores only 0.29, below the halfway mark, even though the model refuses it. The direction tracks how problematic a request *sounds*, and one number per prompt is a summary, not the whole mechanism. That will matter later.

@@code code/experiments/viz.py::at:refusal strip (A1)+16 | viz.py · one number per prompt

@@note heretic:src/heretic/model.py::def:Model.get_residuals | Heretic computes these per-prompt residuals but only uses their means; the per-prompt projection is our diagnostic.

@step d3 scene=canvas:direction focus=d3

## A refinement: projected abliteration

@@q Should the direction keep its harmless component?

Part of $\hat r$ points along the average harmless activation itself. Removing *that* part also pushes ordinary answers away from where they normally sit. Jim Lai's "projected abliteration" (October 2025) subtracts it first:

::: drawing
Remove the teal component of $\hat r$ (along the bottom) and what is left, $r_{\text{proj}}$, points straight up: orthogonal to the harmless mean. On the right, what each version does to an ordinary activation $h$: plain $\hat r$ moves it, $\hat r_{\text{proj}}$ leaves it where it was.
:::

$$
r_{\text{proj}} = \hat r - (\hat r^\top \hat\mu^{\text{good}})\,\hat\mu^{\text{good}}
$$

::: heretic abliteration.py · orthogonalize_direction
Heretic 2.x applies this by default in its `Abliteration` modifier. We implement it (`project_out_good` in `residuals.py`) but leave it **off**, so that our comparison with Heretic is plain directional ablation on both sides.
:::

@@code code/src/heretic_mini/residuals.py::def:project_out_good

