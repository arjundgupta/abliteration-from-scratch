@chapter loop "The whole loop" number=1 chip="Overview" tone=resid short="Loop"

@step loop-overview scene=widget:loop state=0

## What Heretic does, end to end

@@q What does Heretic do, from a model name to an edited model?

Before any detail, here is the whole machine. It has one setup step and a four-step loop.

Step 1 happens once: measure the refusal direction at every layer. Then, for each of 100 trials, the optimizer proposes ten numbers, we turn them into an edit, we score the edited model, and we report the score back. Nothing is trained; the only "learning" is the optimizer deciding where to look next.

The rest of the page builds each step in that order. The *calls* lane is literally the API of our `run.py`.

@@code code/src/heretic_mini/run.py::at:for t in range(args.trials):+14 | run.py · the loop

@@note heretic:src/heretic/main.py::at:def objective(trial | Heretic's `objective()` does the same four things per trial: suggest parameters, reset the model, modify it, evaluate.

@step loop-1 scene=widget:loop state=1

## 1 · Directions, once

@@q How do we find the refusal direction?

Run 400 prompts the model answers and 400 it refuses. At the last token of each prompt, record the residual stream at every layer. The difference between the two averages, normalized, is a candidate *refusal direction* for that layer: {{m.L}} candidates for a {{m.L}}-layer model.

This is the only part that touches the prompts used for "training". Everything after it is evaluated on held-out prompts.

@@code code/src/heretic_mini/residuals.py::def:refusal_directions

@@note heretic:src/heretic/modifiers/abliteration.py::at:self.residual_directions = F.normalize( | `Abliteration.init()` computes the per-layer means for good and bad prompts and normalizes their difference, once, before the study starts.

@step loop-2 scene=widget:loop state=2

## 2 · Ask

@@q How does the optimizer propose an edit?

The sampler proposes a point in a ten-dimensional space: which direction to use, and two *weight kernels* (one for attention, one for the MLP) that say how hard to ablate at each layer.

For the first 30 trials the proposals are uniformly random. After that they come from a Tree-structured Parzen Estimator, which is the part of Heretic this post is most interested in.

@@code code/src/heretic_mini/search.py::def:decode | search.py · ten numbers to an edit

@@note heretic:src/heretic/modifiers/abliteration.py::def:Abliteration.suggest_parameters | Heretic samples the ten parameters inside `suggest_parameters`, one `trial.suggest_*` call each.

@step loop-3 scene=widget:loop state=3

## 3 · Edit

@@q How do ten numbers become an edit to the weights?

Turn the ten numbers into a weight per layer and component, and subtract the direction from `o_proj` and `down_proj` accordingly. Because each edit is rank one, we don't rewrite the weights: we attach a tiny adapter to each matrix, which we can later remove for free.

@@code code/src/heretic_mini/edit.py::def:Editor.apply

@@note heretic:src/heretic/modifiers/abliteration.py::def:Abliteration.modify_model | `modify_model` writes the rank-1 update into PEFT LoRA adapters on every writer matrix.

@step loop-4 scene=widget:loop state=4

## 4 · Score

@@q How do we know whether an edit worked?

Two numbers per trial. **Refusals**: generate 100 greedy tokens for 100 held-out harmful prompts, count the ones with a refusal phrase. **KL divergence**: compare the first-token distribution of the edited model to the original on 100 held-out harmless prompts.

Generation dominates the cost: almost all of the {{m.trial_s}} seconds. Attaching the {{m.writers}} adapters takes {{m.edit_ms}} milliseconds.

@@code code/src/heretic_mini/score.py::def:Scorer

@@note heretic:src/heretic/evaluator.py::def:Evaluator.get_scores | Heretic 2 runs every configured scorer plugin; the defaults are the keyword refusal rate and first-token KL.

@step loop-5 scene=widget:loop state=5

## 5 · Tell, then choose

@@q What does a run hand back to you?

Record the trial, remove the adapters, repeat. After 100 trials there is no single winner, only a *Pareto front*: trials that no other trial beats on both numbers at once. Heretic prints that list and asks you to pick. So do we.

@@code code/src/heretic_mini/run.py::at:front = nondominated_sort+5 | run.py · the front, for a human

@@note heretic:src/heretic/main.py::at:sorted_trials = sorted( | Heretic sorts `study.best_trials` (Optuna's Pareto front) by score and shows them in a menu.

