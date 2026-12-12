@chapter multi "Two knobs, two objectives" number=10 chip="Pareto" tone=opt short="Multi-objective"

@step tpe2d-multi scene=widget:tpe2d state=multi

## Multivariate: one kernel per trial

With ten knobs, *univariate* TPE treats each knob independently: ten one-dimensional densities, multiplied together. *Multivariate* TPE puts one product kernel on each trial across all knobs at once, so it models which values occurred *together*.

With $n$ good trials $x_1, \dots, x_n$ and $D$ knobs, the two versions of $l(x)$ are

$$
\underbrace{\frac{1}{n+1}\sum_{i} \prod_{d=1}^{D} K_d(x_d;\, x_{i,d})}_{\text{multivariate: one kernel per trial}}
\qquad\text{vs}\qquad
\underbrace{\prod_{d=1}^{D} \frac{1}{n+1}\sum_{i} K_d(x_d;\, x_{i,d})}_{\text{univariate: one mixture per knob}}
$$

where the $+1$ is the prior kernel. Drag the slider to see the ridge sharpen as trials arrive.

@step tpe2d-uni scene=widget:tpe2d state=uni

## Univariate TPE loses combinations

With univariate kernels the model scores good heights and good positions *separately*, so it also rates pairings no good trial used. For knobs that interact as strongly as the height and position of the same tent, those proposals waste trials.

@step k4 scene=canvas:space focus=k4

## Shaped for the optimizer

Multivariate TPE needs every trial to carry every knob, and every range to be fixed. Three details of Heretic's search space follow: [`direction_index` is always sampled](part:unused-index), [`min_weight` is a fraction of `max_weight`](part:min-weight), and [the MLP's `max_weight` is clamped at 0](part:pink-spike), so "don't touch the MLP" gets real probability.

@step dominance scene=widget:fronts state=dominance

## Two objectives: who is “good”?

With one objective, "the best 10%" is obvious. With two it isn't: is 3/100 refusals at KL 0.4 better than 20/100 at KL 0.02?

The standard answer is dominance: trial $a$ dominates $b$ if it is no worse on both numbers and strictly better on at least one. The trials nothing dominates form the Pareto front.

@step fronts scene=widget:fronts state=fronts

## Fronts, then more fronts

Remove the Pareto front, and the remaining trials have a front of their own; repeat. This *non-dominated sorting* ranks every trial without ever weighing refusals against KL. Multi-objective TPE (MOTPE; Ozaki et al., 2020) builds its good set from these fronts: front 1, then front 2, and so on, until 10% of the trials are in.

@step hv scene=widget:fronts state=hv

## Breaking ties with hypervolume

The last front usually doesn't fit exactly. MOTPE keeps the members that add the most *hypervolume*: the area dominated by the good set, measured against a reference point slightly beyond the worst trial. After the split, $l(x)$, $g(x)$ and the ratio work as before.
