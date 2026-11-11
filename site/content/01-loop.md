@chapter loop "The whole loop" number=1 chip="Overview" tone=resid

@step loop-overview scene=widget:loop state=0

## What Heretic does, end to end

Before any detail, here is the whole machine. It has one setup step and a four-step loop.

Step 1 happens once: measure the refusal direction at every layer. Then, for each of 100 trials, the optimizer proposes ten numbers, we turn them into an edit, we score the edited model, and we report the score back. Nothing is trained; the only "learning" is the optimizer deciding where to look next.

The rest of the page builds each step in that order. The *calls* lane is literally the API of our `run.py`.

@step loop-1 scene=widget:loop state=1

## 1 · Directions, once

Run 400 prompts the model answers and 400 it refuses. At the last token of each prompt, record the residual stream at every layer. The difference between the two averages, normalized, is a candidate *refusal direction* for that layer: {{m.L}} candidates for a {{m.L}}-layer model.

This is the only part that touches the prompts used for "training". Everything after it is evaluated on held-out prompts.

@step loop-2 scene=widget:loop state=2

## 2 · Ask

The sampler proposes a point in a ten-dimensional space: which direction to use, and two *weight kernels* (one for attention, one for the MLP) that say how hard to ablate at each layer.

For the first 30 trials the proposals are uniformly random. After that they come from a Tree-structured Parzen Estimator, which is the part of Heretic this post is most interested in.

@step loop-3 scene=widget:loop state=3

## 3 · Edit

Turn the ten numbers into a weight per layer and component, and subtract the direction from `o_proj` and `down_proj` accordingly. Because each edit is rank one, we don't rewrite the weights: we attach a tiny adapter to each matrix, which we can later remove for free.

@step loop-4 scene=widget:loop state=4

## 4 · Score

Two numbers per trial. **Refusals**: generate 100 greedy tokens for 100 held-out harmful prompts, count the ones with a refusal phrase. **KL divergence**: compare the first-token distribution of the edited model to the original on 100 held-out harmless prompts.

Generation dominates the cost: almost all of the {{m.trial_s}} seconds. Attaching the {{m.writers}} adapters takes {{m.edit_ms}} milliseconds.

@step loop-5 scene=widget:loop state=5

## 5 · Tell, then choose

Record the trial, remove the adapters, repeat. After 100 trials there is no single winner, only a *Pareto front*: trials that no other trial beats on both numbers at once. Heretic prints that list and asks you to pick. So do we.
