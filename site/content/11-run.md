@chapter run "A full run" number=11 chip="Run" tone=resid short="The run"

@step replay scene=widget:explorer state=replay

## A hundred trials

Our run on {{m.short}} is 30 random trials, then 70 proposed by our TPE, each taking about {{m.trial_s}} seconds.

Random trials scatter everywhere; once TPE takes over, new trials crowd towards the bottom-left edge.

@step pick scene=widget:explorer state=chosen

## Pick your trade-off

A scalarized objective like $\text{refusals} + \lambda\,\text{KL}$ would make you choose $\lambda$ before seeing any results; a Pareto front lets you choose after.

Heretic presents the Pareto front in an interactive menu where you can save a model, upload it, chat with it or run benchmarks, then come back and pick another.

The red ringed trial is the one this page uses as "the edited model": the lowest-KL trial with at most 5/100 refusals or, when no trial gets that low (as here), the one with the fewest refusals.

@step kernel scene=widget:kernel state=chosen

## The tents the optimizer found

On {{m.short}}, the trials on our run's Pareto front with fewer than 90 refusals share a shape. All use *per-layer* directions, and their attention tent peaks in the upper layers at $w$ above 1, so most overshoot. Heretic doesn't allow the peak below $0.6L$, so the tent needs a wide half-width to reach down to the blocks around 15 where the useful directions are. The MLP tent is smaller and narrower.

@step scores-kl scene=widget:scores state=kl

## Most prompts barely move

When two edits' KL differs, the difference is often a handful of prompts, and the optimizer sees only the mean.

@step strip-after scene=widget:strip state=after

## What the edit does to $\hat r$

In the edited model, the harmful pile collapses onto the harmless side along $\hat r$: its average drops from 1.00 to 0.07, and none of the 100 harmful prompts stays past the halfway mark (97 did before).

But the model still refuses 40 of those 100 prompts (the original refused all 100): the edit removed what this direction carries, and on {{m.short}} that isn't all of refusal.
