@chapter space "Step 5 · The search space" number=9 chip="Step 5" tone=opt

@step k1 scene=canvas:space focus=k1

## Ten knobs

One trial is fully described by ten numbers. Here they are, with the exact ranges Heretic uses for a model whose last block is $L = {{m.Lm1}}$.

::: drawing
The violet rows exist twice, once per writer matrix: 2 + 4 × 2 = 10 knobs.
:::

```python title=search.py
def search_space(n_layers):
    L = n_layers - 1
    space = [Categorical("direction_scope", ("global", "per layer")),
             Float("direction_index", 0.4 * L, 0.9 * L)]
    for c in ("attn.o_proj", "mlp.down_proj"):
        low = -0.25 if c == "mlp.down_proj" else 0.8
        space += [Float(f"{c}.max_weight", low, 1.5),
                  Float(f"{c}.max_weight_position", 0.6 * L, 1.0 * L),
                  Float(f"{c}.min_weight", 0.0, 1.0),
                  Float(f"{c}.min_weight_distance", 1.0, 0.6 * L)]
    return space
```

::: heretic abliteration.py:227
Identical parameters and ranges to Heretic's [`suggest_parameters`](https://github.com/p-e-w/heretic/blob/v2.1.0/src/heretic/modifiers/abliteration.py#L227). Its comment: "The parameter ranges are based on experiments with various models and much wider ranges. They are not set in stone."
:::

@step k2 scene=canvas:space focus=k2

## A fractional layer

`direction_index` is a float. Index 16.4 means: 60% of layer 16's direction plus 40% of layer 17's, renormalized:

::: drawing
Two neighbouring directions blend along the fat arrows into the fractional one, $\hat r_{16.4}$.
:::

$$
\hat r_{16.4} = \frac{0.6\,\hat r_{16} + 0.4\,\hat r_{17}}{\lVert 0.6\,\hat r_{16} + 0.4\,\hat r_{17} \rVert}
$$

The cosine heatmap from the interp chapter is why this is sensible: neighbouring directions are similar, so their blends are reasonable candidates too. For the optimizer it turns {{m.L}} unrelated categorical choices into one smooth knob.

With `direction_scope = "per layer"`, the index is ignored and every block ablates its own $\hat r_\ell$.

@step k3 scene=canvas:space focus=k3

## The weight kernel

For each writer matrix, the per-layer weight is a tent:

::: drawing
The red tent is the formula in the lavender box; each violet bar is one layer's weight.
:::

$$
w(\ell) = \begin{cases} w_{\max} + \dfrac{|\ell - p|}{D}\,(w_{\min} - w_{\max}) & |\ell - p| \le D \\[4pt] 0 & \text{otherwise} \end{cases}
$$

with peak height $w_{\max}$ at layer $p$, falling linearly to $w_{\min}$ at distance $D$, and zero beyond. Layers outside the tent aren't touched at all.

```python title=edit.py
@dataclass
class Kernel:
    max_weight: float
    peak: float        # max_weight_position
    min_weight: float
    width: float       # min_weight_distance

    def __call__(self, layer):
        d = abs(layer - self.peak)
        if d > self.width:
            return 0.0
        return self.max_weight + (d / self.width) * (self.min_weight - self.max_weight)
```

@step kernel scene=widget:kernel

## Play with it

Two tents, attention in dark violet and the MLP in light violet, side by side for every layer. The buttons load the tents of real trials from our run's Pareto front.

On {{m.short}} our best edits share a shape. Every one uses *per-layer* directions rather than one global direction. The attention tent peaks around block 21 to 26 at $w$ between 1.3 and 1.5, and the MLP tent sits around block 21 to 23 at about 1 to 1.3: overshooting is the norm, not the exception. And the tents are very wide, 17 to 21 layers each side, so that they reach down to the blocks around 15 where the directions that work live. Remember that peak position: Heretic doesn't allow it below $0.6L$.

@step k4 scene=canvas:space focus=k4

## Shaped for the optimizer

Three details only make sense once you know the optimizer is a multivariate TPE:

::: drawing
The pink spike in the small histogram is the probability the clamp puts on exactly zero.
:::

1. **`direction_index` is always sampled**, even when `direction_scope = "per layer"` ignores it. Multivariate TPE needs every trial to carry every parameter; conditional parameters break it.
2. **`min_weight` is a fraction of `max_weight`.** The natural range, $[0, w_{\max}]$, would depend on another parameter, and TPE can only model fixed ranges.
3. **The MLP's `max_weight` starts at −0.25 and is clamped to 0.** A continuous sampler never hits exactly 0, but here a seventh of the range maps to 0, so "don't touch the MLP" gets real probability. Heretic added this after finding that the MLP often isn't needed and does more damage (issue #202).

@step k5 scene=canvas:space focus=k5

## Why not a grid?

Five values per knob across ten knobs is $5^{10} \approx 9.8$ million trials. At {{m.trial_s}} seconds each, that's {{m.grid_years}} years on {{m.hw_short}}.

::: drawing
The 36 dots are a two-knob grid; the lavender box is what ten knobs would cost.
:::

We get about 100 trials. Random search would spend them evenly over a ten-dimensional box, almost all of it uninteresting. What we need is a sampler that looks at the trials so far and puts the next one somewhere promising. That is Bayesian optimization, and Heretic's flavour of it is next.

