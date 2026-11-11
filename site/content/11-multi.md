@chapter multi "Two knobs, two objectives" number=11 chip="Step 6" tone=opt short="Multi-objective"

@step tpe2d-multi scene=widget:tpe2d state=multi

## Multivariate: one kernel per trial

@@q What changes with ten knobs instead of one?

Back to ten knobs. The original TPE treats each knob independently: ten one-dimensional densities, multiplied together. *Multivariate* TPE (as in BOHB, Falkner et al. 2018) puts one product kernel on each trial across all knobs at once, so it remembers which values went *together*.

With $n$ good trials $x_1, \dots, x_n$ and $D$ knobs, the two versions of $l(x)$ are

$$
\underbrace{\frac{1}{n+1}\sum_{i} \prod_{d=1}^{D} K_d(x_d;\, x_{i,d})}_{\text{multivariate: one kernel per trial}}
\qquad\text{vs}\qquad
\underbrace{\prod_{d=1}^{D} \frac{1}{n+1}\sum_{i} K_d(x_d;\, x_{i,d})}_{\text{univariate: one mixture per knob}}
$$

(the $+1$ is the prior kernel). The first keeps each trial's values together; the second multiplies per-knob densities, so it also rates highly any mix of values that were good separately.

The plot shows $\log l - \log g$ over two of the ten knobs, the attention tent's peak position and height, using our run's real history. Slide to see how it sharpens as trials arrive.

@@code code/src/heretic_mini/tpe.py::def:Parzen.log_pdf

@@note heretic:src/heretic/main.py::at:multivariate=True | Heretic forces multivariate TPE on.

@step tpe2d-uni scene=widget:tpe2d state=uni

## Univariate forgets combinations

@@q What goes wrong if each knob is modelled alone?

Switch to univariate kernels and the ridge smears into a cross: the model likes good heights and good positions *separately*, including pairings no good trial ever used. With strongly interacting knobs, like the height and position of the same tent, that wastes trials.

Heretic sets `multivariate=True`. That is also why its search space avoids conditional and variable-range parameters: Optuna's multivariate TPE can't handle them.

@@code code/src/heretic_mini/tpe.py::at:# univariate:+1 | tpe.py · the univariate alternative

@@note heretic:src/heretic/modifiers/abliteration.py::at:# Note that we always sample this parameter | The comment explaining why Heretic's space has no conditional parameters.

@step dominance scene=widget:fronts state=dominance

## Two objectives: who is “good”?

@@q With two objectives, which trial is better?

With one objective, "the best 10%" is obvious. With two, it isn't: is 3/100 refusals at KL 0.4 better than 20/100 at KL 0.02?

The standard answer is dominance: trial $a$ dominates $b$ if it is no worse on both numbers and strictly better on at least one. The ringed trial is dominated by nothing (the green region is empty), so it is on the Pareto front.

@@code code/src/heretic_mini/tpe.py::def:dominates

@@note optuna:optuna/study/_multi_objective.py::def:_dominates | Optuna's dominance test, used to build Heretic's Pareto front.

@step fronts scene=widget:fronts state=fronts

## Fronts, then more fronts

@@q How do we rank trials without weighing one score against the other?

Remove the Pareto front, and the remaining trials have a front of their own; repeat. This *non-dominated sorting* ranks every trial without ever weighing refusals against KL.

Multi-objective TPE (MOTPE; Ozaki et al., 2020) builds the good set from these fronts: take front 1, then front 2, and so on, until 10% of the trials are in.

@@code code/src/heretic_mini/tpe.py::def:nondominated_sort

@@note optuna:optuna/study/_multi_objective.py::def:_fast_non_domination_rank | Optuna ranks trials into fronts with fast non-dominated sorting.

@step hv scene=widget:fronts state=hv

## Breaking ties with hypervolume

@@q How are ties on the last front broken?

The last front usually doesn't fit exactly. MOTPE keeps the members that add the most *hypervolume*: the area dominated by the good set, measured against a reference point just beyond the worst trial. (The figure uses the results table's convention instead, refusals and KL capped at 1, so its number matches the table.) After that, $l(x)$, $g(x)$ and the ratio work exactly as before.

```python title=tpe.py
def split_good_bad(Y, n_good):
    good = []
    for front in nondominated_sort(Y):
        if len(good) + len(front) <= n_good:
            good += front
            continue
        ...  # greedily add the front member with the largest hypervolume gain
        break
```

@@note optuna:optuna/_hypervolume/hssp.py::def:_solve_hssp | Optuna's hypervolume subset selection, used when the last front doesn't fit.

@step t5 scene=canvas:tpe focus=t5

## The optimizer changed under Heretic's feet

@@q Did the optimizer under Heretic change?

One detail that surprised me. Heretic 1.x required `optuna>=4.5`. Heretic 2.x pins `optuna~=5.0`. Diffing the two releases' TPE code shows that Optuna 5.0:

- **dropped the hypervolume-contribution weights** that MOTPE gave members of the good set (they are now uniform),
- **removed the cap of 25** on the size of the good set for multi-objective studies (it is now $\lceil 0.1\,n \rceil$),
- and rewrote the kernel-bandwidth code.

None of this changes Heretic's own code, but it changes what Heretic's optimizer does. Our `tpe.py` uses uniform weights like Optuna 5 and the 4.x bandwidth rule; the comparison chapter runs both our TPE and Optuna 5's against Heretic.

::: drawing
The panel recaps how MOTPE picks its good set: front 1 is the red staircase, front 2 the violet one, and the yellow area is the hypervolume front 1 dominates.
:::

@@code code/src/heretic_mini/tpe.py::at:self.log_w = torch.full+0 | tpe.py · uniform weights, like Optuna 5

@@note optuna:optuna/samplers/_tpe/sampler.py::def:default_gamma_multiobjective | Optuna 5.0's uncapped multi-objective γ, one of the changes that shipped under Heretic 2.

