@chapter tpe "Step 6 · TPE, from scratch" number=10 chip="Step 6" tone=opt short="TPE"

@step t1 scene=canvas:tpe focus=t1

## An expensive black box

@@q What kind of problem is the optimizer facing?

From the optimizer's point of view, a trial is a function $f(x) \to (\text{refusals}, \text{KL})$ that takes {{m.trial_s}} seconds even on an H100, has no gradient (generation and keyword matching aren't differentiable), returns noisy and discrete values, and returns two of them.

::: drawing
Ten numbers go into the dark box; two come out, {{m.trial_s}} seconds later.
:::

Bayesian optimization handles exactly this situation with two pieces. A **surrogate** is a cheap model of the objective, refit after every finished trial. An **acquisition function** scores candidate points using the surrogate, trading off "looks good" against "we know little here"; the next trial is its maximum. The classic version uses a Gaussian process for $p(y \mid x)$ as the surrogate and expected improvement as the acquisition function. TPE keeps expected improvement but flips the surrogate around: it models $p(x \mid y)$ instead. The one-knob figure in the next steps shows both pieces at work.

@@code code/src/heretic_mini/run.py::def:OptunaSampler | run.py · the same ask/tell interface over Optuna

@@note heretic:src/heretic/main.py::at:sampler=TPESampler( | Heretic's sampler: Optuna's TPE, multi-objective, multivariate.

@step tpe-startup scene=widget:tpe1d state=startup

## TPE on one knob

@@q Where does TPE start?

To see the algorithm, shrink the problem to one knob: which layer's direction to ablate, at $w = 1$ everywhere. The objective is real: refusals from our layer sweep, interpolated between layers.

Like Heretic, TPE starts with a few uniformly random trials, here 8 (Heretic uses 30 out of 100). Without them there is nothing to model.

::: drawing
"Show truth" reveals the full sweep curve that TPE never sees. "Next trial" runs one more round of everything below.
:::

@@code code/src/heretic_mini/tpe.py::def:TPE._random

@@note heretic:src/heretic/main.py::at:n_startup_trials=settings.n_startup_trials | 30 uniform random trials before TPE starts modelling.

@step tpe-split scene=widget:tpe1d state=split

## Split the history

@@q How does TPE decide which trials were good?

Sort the finished trials by score and call the best fraction $\gamma$ "good" and the rest "bad". The dashed line is the threshold $y^*$ between them.

From here on, TPE stops caring about the actual scores. It only asks: *where* in $x$ do good trials sit, and where do bad ones sit? Heretic, through Optuna, uses $\gamma = 10\%$; this demo starts at 25% so there's more than one good point to look at.

@@code code/src/heretic_mini/tpe.py::def:split_good_bad

@@note optuna:optuna/samplers/_tpe/sampler.py::def:_split_complete_trials_multi_objective | Optuna's multi-objective split: fill the good set front by front, break the last front by hypervolume.

@step t2 scene=canvas:tpe focus=t2

## Forget the scores

@@q What does TPE keep from each trial's score?

One bit: good or bad. Sorted by score, the history splits at the $\gamma$ line, and from then on the scores never enter the math again. What's left is a question about $x$ alone: where do the good trials sit, and where do the bad ones sit?

::: drawing
On the left, the trials sorted by score (cell size is the score); the red dashed line is the $\gamma$ split, with the good ones in green. On the right, the same trials placed by their knob value $x$.
:::

With two objectives "sorted by score" needs a definition, which is what the multi-objective chapter is about. Everything else on this page stays the same.

@@code code/src/heretic_mini/tpe.py::at:good, bad = split_good_bad+2 | tpe.py · split, then fit one density per group

@@note optuna:optuna/samplers/_tpe/sampler.py::def:default_gamma_multiobjective | How many trials count as good: $\lceil 0.1\,n \rceil$, with no cap in the multi-objective case.

@step tpe-densities scene=widget:tpe1d state=densities

## Two densities

@@q How does TPE describe where good and bad trials sit?

Fit a density to each group: $l(x)$ to the good trials, $g(x)$ to the bad ones. TPE uses Parzen estimators: one Gaussian bump on each trial, plus one wide "prior" bump in the middle, averaged.

$l(x)$ is high where good trials cluster. $g(x)$ is high where bad trials do, and also wherever the bulk of random exploration happened to land.

@@code code/src/heretic_mini/tpe.py::def:Parzen.__init__

@@note optuna:optuna/samplers/_tpe/parzen_estimator.py::def:_ParzenEstimator.__init__ | Optuna builds one Parzen estimator from the good trials and one from the bad.

@step tpe-candidates scene=widget:tpe1d state=candidates

## Candidates from $l(x)$

@@q Where does TPE look for the next trial?

Draw 128 samples from $l(x)$: pick a bump at random, then sample from it. Most candidates land near good trials, with some spread from the bandwidth and the prior.

Heretic sets `n_ei_candidates=128` where Optuna's default is 24. More candidates means a more thorough search for the maximum of the ratio below, and so a greedier optimizer.

@@code code/src/heretic_mini/tpe.py::def:Parzen.sample

@@note heretic:src/heretic/main.py::at:n_ei_candidates=128 | Heretic raises Optuna's default of 24 candidates to 128.

@step tpe-ratio scene=widget:tpe1d state=ratio

## Pick the best ratio

@@q Which candidate does it pick?

Score every candidate by $\log l(x) - \log g(x)$ and run the trial with the highest score. The amber curve is that score across the whole axis; the dashed line marks the winning candidate.

That's the entire algorithm: no Gaussian process, no matrix inversion, nothing that grows worse than linearly in the number of trials.

@@code code/src/heretic_mini/tpe.py::at:X, Cx = l.sample(self.n_candidates, self.gen)+3 | tpe.py · score candidates, keep the best

@@note optuna:optuna/samplers/_tpe/sampler.py::def:TPESampler._compute_acquisition_func | Optuna's acquisition function is the same difference of log-densities.

@step tpe-run scene=widget:tpe1d state=run

## Repeat

@@q What happens as trials accumulate?

Each new trial joins the history, the split moves, the densities sharpen. Watch trials pile up in the valley where refusals are low, while the occasional one still lands elsewhere because the prior and the bandwidth never let $l(x)$ reach zero.

Press "Run 15" a few times, or "Reset" to start over.

@@code code/src/heretic_mini/tpe.py::def:TPE.tell

@@note heretic:src/heretic/main.py::at:study.optimize( | Optuna runs the ask/tell loop for Heretic inside `study.optimize`.

@step t3 scene=canvas:tpe focus=t3

## Why the ratio is the right thing to maximize

@@q Why is l(x)/g(x) the right thing to maximize?

Expected improvement over the threshold $y^*$ is

::: drawing
Read the lavender box top to bottom. The last red line is the whole reason TPE works.
:::

$$
\mathrm{EI}(x) = \int_{-\infty}^{y^*} (y^* - y)\, p(y \mid x)\, dy .
$$

TPE models $p(x \mid y)$ instead: $l(x)$ if $y < y^*$, $g(x)$ otherwise, with $p(y < y^*) = \gamma$ by construction. Bayes' rule and a few lines of algebra (Bergstra et al., 2011) give

$$
\mathrm{EI}(x) \;\propto\; \left(\gamma + (1-\gamma)\,\frac{g(x)}{l(x)}\right)^{-1},
$$

which increases with $l(x)/g(x)$. Maximizing the ratio *is* maximizing expected improvement, without ever modelling $y$ itself.

@@code code/src/heretic_mini/tpe.py::L1-L14 | tpe.py · the algorithm in its docstring

@@note optuna:optuna/samplers/_tpe/sampler.py::def:TPESampler | Optuna's TPESampler docstring cites the same Bergstra et al. (2011) derivation.

@step t4 scene=canvas:tpe focus=t4

## The Parzen estimator, precisely

@@q How exactly are the densities built?

All knobs are rescaled to $[0, 1]$. Each of the $n$ trials in a group contributes a normal kernel truncated to $[0, 1]$; one extra kernel centred at 0.5 with width 1 acts as a prior:

::: drawing
Green bumps are kernels on the good trials and their sum is $l(x)$. The grey curve $g(x)$ is built the same way from the grey dots.
:::

$$
l(x) = \frac{1}{n+1}\Big[\sum_{i=1}^{n} \mathcal{N}_{[0,1]}(x;\, x_i, \sigma) + \mathcal{N}_{[0,1]}(x;\, 0.5, 1)\Big], \qquad \sigma = 0.2\, n^{-1/(d+4)}
$$

The bandwidth rule is a Scott-style rule that shrinks as trials accumulate, with a floor ("magic clip") of $1/\min(100, n+2)$ so kernels never become spikes.^[Optuna 4.x uses exactly this rule for multivariate TPE. Optuna 5.0, which Heretic 2.x pins, rewrote the bandwidth logic. We implement the 4.x version because it is simpler to explain.]

@@code code/src/heretic_mini/tpe.py::at:sigma = 0.2 * max(n, 1)+3 | tpe.py · bandwidth, clip, prior

@@note optuna:optuna/samplers/_tpe/parzen_estimator.py::at:def compute_sigmas() | Optuna 5's bandwidths come from the distance to neighbouring observations, with the same "magic clip" floor.

@step t6 scene=canvas:tpe focus=t6

## One round, in code

@@q What does one round of TPE look like in code?

The heart of `tpe.py`. Everything else in the file is the Parzen estimator and the Pareto bookkeeping:

::: drawing
The left column is one round of TPE, top to bottom; the red arrow loops back after each trial.
:::

```python title=tpe.py
def ask(self):
    n_choices = [len(p.choices) for p in self.cats]
    if len(self.Y) < self.n_startup:               # pure exploration
        return self._random()
    U = torch.tensor(self.U, dtype=torch.float64)
    C = torch.tensor(self.C, dtype=torch.long).view(len(self.Y), -1)
    n_good = max(1, math.ceil(self.gamma * len(self.Y)))
    good, bad = split_good_bad(self.Y, n_good)
    l = Parzen(U[good], C[good], n_choices, self.multivariate)
    g = Parzen(U[bad], C[bad], n_choices, self.multivariate)
    X, Cx = l.sample(self.n_candidates, self.gen)
    score = l.log_pdf(X, Cx) - g.log_pdf(X, Cx)    # log l(x) - log g(x)
    best = int(score.argmax())
    return self._to_params(X[best], Cx[best])
```

The categorical knob (`direction_scope`) gets the same treatment with a different kernel: most of its mass on the observed choice, a little on the others.

::: heretic main.py:741
`TPESampler(n_startup_trials=30, n_ei_candidates=128, multivariate=True, seed=...)` with one direction per scorer ([source](https://github.com/p-e-w/heretic/blob/4f89482c0d63f2552a582215939910f9f45a3e5f/src/heretic/main.py#L741)).
:::

