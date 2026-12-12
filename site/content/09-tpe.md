@chapter tpe "TPE, from scratch" number=9 chip="TPE" tone=opt short="TPE"

@step t1 scene=canvas:tpe focus=t1

## An expensive black box

To the optimizer, [a trial](part:black-box) is an expensive black box with [two noisy outputs](part:two-numbers) and no gradient.

Bayesian optimization is built for this. A **surrogate**, a cheap model of the objective, is refit after each trial; an **acquisition function** uses it to score candidate points, trading off "looks good" against "we know little here", and the next trial is its maximum. TPE uses expected improvement as its acquisition function, with a surrogate that models $p(x \mid y)$: where good and bad trials sit.

@step tpe-startup scene=widget:tpe1d state=startup

## TPE on one knob

Shrink the problem to one knob: which layer's direction to ablate, at $w = 1$ everywhere. The objective is real: refusals from our layer sweep, interpolated between layers.

TPE starts with a few uniformly random trials, here 8, because without a history there is nothing to model.

@step tpe-split scene=widget:tpe1d state=split

## Split the history

Sort the finished trials by score and call the best fraction $\gamma$ "good" and the rest "bad"; the score at the boundary is the threshold $y^*$. Heretic uses $\gamma = 10\%$; the demo starts at 25% so there is more than one good point.

@step t2 scene=canvas:tpe focus=t2

## Forget the scores

Each score now contributes one bit, [good](part:good-trials) or [bad](part:bad-trials), and never enters the math again.

@step tpe-densities scene=widget:tpe1d state=densities

## Two densities

Fit $l(x)$ to the good trials and $g(x)$ to the bad ones. Each is a Parzen estimator: one Gaussian bump on each trial plus one wide "prior" bump in the middle, averaged. $g(x)$ is high where bad trials cluster, including wherever most of the random trials landed.

@step tpe-candidates scene=widget:tpe1d state=candidates

## Candidates from $l(x)$

Draw 128 samples from $l(x)$: pick a bump at random, then sample from it. Most land near good trials, with some spread from the bandwidth and the prior. More candidates mean a more thorough search for the maximum of $l(x)/g(x)$, and so a greedier optimizer.

@step tpe-ratio scene=widget:tpe1d state=ratio

## Pick the best ratio

Score every candidate by $\log l(x) - \log g(x)$ and run the one with the highest score.

@step tpe-run scene=widget:tpe1d state=run

## Repeat

With every trial the split moves and the densities sharpen. Press "Run 15" a few times: trials pile up in the valley where refusals are low, but some land elsewhere, because the prior and the bandwidth keep $l(x)$ above zero.

@step t3 scene=canvas:tpe focus=t3

## Why the ratio is the right thing to maximize

TPE never models the score, but picking the highest $l(x)/g(x)$ maximizes [expected improvement](part:ei-line). [Bayes' rule](part:bayes-line) rewrites expected improvement in terms of $l$ and $g$, and [the result](part:result-lines) grows with the ratio.

@step t4 scene=canvas:tpe focus=t4

## The Parzen estimator, precisely

Each trial contributes [a kernel](part:green-bumps), plus one wide prior kernel, and [the bandwidth](part:bandwidth) shrinks as trials accumulate.

@step t6 scene=canvas:tpe focus=t6

## One round, in code

[`ask`](part:ask-code) is the core of `tpe.py`; the rest of the file is the Parzen estimator and the Pareto bookkeeping. The categorical knob (`direction_scope`) gets the same treatment with a different kernel: most of its mass on the observed choice, a little on the others.
