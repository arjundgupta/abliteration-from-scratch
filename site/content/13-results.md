@chapter results "Mine vs Heretic" number=13 chip="Results" tone=bad short="Results"

@step results scene=widget:results state=fronts

## Same model, same prompts, 100 trials each

@@q How do we compare the rebuild with Heretic fairly?

Time for the comparison. Every run below uses {{m.short}} and has the same:

- datasets and splits (`train[:400]` for directions, `test[:100]` for scoring), system prompt, refusal markers, and greedy 100-token generations;
- search space, with identical parameters and ranges;
- budget: 100 trials, the first 30 random, `n_ei_candidates = 128`, multivariate kernels.

What differs:

- **heretic-mini · our TPE**: every line written for this post.
- **heretic-mini · Optuna TPE**: our edit and scoring code, with Optuna 5.0's `TPESampler` swapped in. This isolates the optimizer.
- **Heretic 2.1 · Abliteration**: the real thing, `pip install heretic-llm==2.1.0`, with projected directions and row normalization switched off so that the edit is the same plain ablation.
- **Heretic 2.1 · ARA (default)**: Heretic out of the box. A different edit (last chapter) with its own six-knob search space, but the same scores and budget.

The hollow grey circles are the manual baseline from Step 4: one layer's direction, $w = 1$ everywhere. All four runs used one GPU each of a 4×H100 machine on Lambda; the layer sweep ran on an A100.

::: heretic experiments/heretic/config.toml
`modifiers = [Abliteration]`, `orthogonalize_direction = false`, `row_normalization = "none"`, `n_trials = 100`, `n_startup_trials = 30`, `seed = 0`. Heretic picked a batch size of 128 by benchmarking; it found no common response prefix to strip, as expected for a non-reasoning model.
:::

@@code code/experiments/heretic/config.toml | the Heretic run, configured to match

@step results-parity scene=widget:parity state=r

## First: is it really the same thing?

@@q Does the rebuild compute the same thing as Heretic?

Before comparing optimizers, check the rebuild. Heretic and our code with Optuna's sampler, both seeded with 0, draw the **same parameters** for the first 31 trials, until their scores differ slightly and the two samplers' histories diverge. On those trials, two independent implementations scored the identical edit.

The refusal counts are identical in 22 of the 31 trials and never more than 2/100 apart. KL agrees to a median relative difference of 2.8%. The residual gaps are what you'd expect from different batch sizes (Heretic benchmarks its own and picked 128; we use 50), PEFT LoRA layers versus forward hooks, and bfloat16 arithmetic.

On the smaller model the same check gives 30 shared trials, refusals within 4/100 and KL within a median 4.7%. The rebuild computes what Heretic computes.

@@code code/experiments/parity.py::at:heretic, mini = load+4 | parity.py · find shared trials

@@note heretic:src/heretic/modifiers/abliteration.py::at:lora_A = (v @ W).view(1, -1) | Heretic's edit: the same rank-1 update we compute, applied through PEFT.

@step results-numbers scene=widget:results state=fronts

## What the numbers say

@@q How do the four runs compare?

Recorded results on {{m.short}}, seed 0 for every run (more seeds in three steps):

| run | fewest refusals | KL there | hypervolume | median trial |
|---|---|---|---|---|
| heretic-mini · our TPE | 40/100 | 0.54 | 0.409 | 5.8 s |
| heretic-mini · Optuna TPE | 85/100 | 0.51 | 0.125 | 5.8 s |
| Heretic 2.1 · Abliteration | 86/100 | 0.19 | 0.129 | 4.1 s |
| Heretic 2.1 · ARA (default) | **0/100** | 0.48 | **0.971** | 7.1 s |
| manual: layer 15, $w = 1$ | 11/100 | 0.49 | | |

This is not the picture the walkthrough set up. On {{m.short}}, **plain directional ablation over Heretic's search space barely works.** Heretic's own run never got below 86 refusals out of 100, and our code with Optuna's sampler stopped at 85; with the same parameters they would have found the same edits, as the parity check shows. Our own TPE got to 40/100. ARA, Heretic's actual default, reaches zero.

@@code code/experiments/summary.py::at:for name in+12 | summary.py · the table

@@note heretic:src/heretic/main.py::at:sorted_trials = sorted( | The front Heretic hands you is the same `study.best_trials` we plot.

@step results-why scene=widget:results state=fronts

## Why the search misses on this model

@@q Why does the directional search miss on this model?

Go back to the layer sweep in Step 4. On {{m.short}} only the directions from blocks **15, 16 and 19** do much, and their neighbours (14, 17, 18) do almost nothing. The target is narrow, and Heretic's search space approaches it awkwardly:

- `direction_index` covers blocks 14 to 31.5, so a random global draw lands on 15 to 16.9 only about one time in nine, and half of all draws are "per layer" anyway;
- `max_weight_position` must be at least $0.6L = 21$, so the tent can never *peak* where the useful directions live, only reach back to them with a wide half-width;
- none of the 30 random trials in either Optuna-sampled run got below 85/100, so TPE never saw a "good" region worth exploiting. With nothing to learn about refusals, both runs spent their remaining trials lowering KL among bad edits, and 91 of their 100 trials ended up "per layer".

Our sampler happened to start in a different place: its best trial uses per-layer directions with an attention tent peaking at block 24.7 and a half-width of 20.8, reaching all the way down to block 4. That got to 40/100. Two more seeds per sampler, two steps on, show how much of that is luck.

@@code code/src/heretic_mini/search.py::at:Float(f"{c}.max_weight_position"+0 | search.py · the peak range

@@note heretic:src/heretic/modifiers/abliteration.py::at:max_weight_position = trial.suggest_float( | The [0.6L, L] range that keeps every tent's peak above block 21 on this model.

@step results-baseline scene=widget:results state=fronts

## The uncomfortable baseline

@@q How does the simplest edit compare?

The hollow circle at 11/100, KL 0.49, is the "manual" edit: block 15's direction at $w = 1$ on every writer in every block. One evaluation (after a 36-trial sweep) beats every directional trial that any optimizer run found, by a wide margin on refusals.

It is technically inside Heretic's space, but only at a corner: global direction index 15, both tents peaking at the lowest allowed position ($0.6L$) with the widest allowed half-width ($0.6L$) and $w_{\min} = w_{\max} = 1$. Random search essentially never lands on corners, and TPE only goes where earlier trials point.

::: key Lessons
1. Seed the search with the obvious baseline. Optuna's `study.enqueue_trial` makes this one line.
2. The search space encodes a prior (refusal is edited best in the upper 40% of the network). On {{m.short}} that prior is wrong, and no optimizer can recover what the space leaves out.
:::

@@code code/experiments/sweep.py::at:everywhere = Kernel+4 | sweep.py · the baseline edit

@@note heretic:src/heretic/main.py::at:study.optimize( | Heretic doesn't seed the study with a baseline; it starts from 30 random trials.

@step results-progress scene=widget:results state=progress

## Does the optimizer earn its keep?

@@q Does the optimizer help, or is it luck?

The progress view plots each run's hypervolume after every trial. In the shaded random phase the curves are pure luck. Ours climbs in steps once TPE takes over (none of its 30 random trials got below 93/100; four TPE trials got below 50). The Optuna-sampled runs stay flat: they found their best edits in the random phase, and TPE couldn't improve on them.

Is our sampler just luckier? I ran both samplers twice more, with seeds 1 and 2:

| sampler | seed 0 | seed 1 | seed 2 | hypervolume (0 / 1 / 2) |
|---|---|---|---|---|
| our TPE | 40/100 | 55/100 | **30/100** | 0.41 / 0.36 / 0.62 |
| Optuna 5.0 TPE | 85/100 | 60/100 | 66/100 | 0.13 / 0.25 / 0.26 |

Fewest refusals reached in 100 trials. Our TPE came out ahead on every seed. On the smaller model the two were close (4 and 7 refusals, one seed each). The samplers differ in the details covered in the TPE chapter (Optuna 5's rewritten bandwidths and its handling of the categorical knob among them), and three seeds don't tell us which difference matters. But the spread is the real lesson: the same sampler, given a different seed, ends anywhere from 30 to 55 refusals. Neither sampler reliably finds the narrow region where directional ablation works on this model.

@@code code/experiments/seeds.py::at:for sampler in+10 | seeds.py · the seed table

@@note heretic:src/heretic/main.py::at:seed=settings.seed | The seed is a setting; changing it gives a different 30 random trials and a different run.

@step results-ara scene=widget:results state=fronts

## And Heretic's actual default?

@@q How does Heretic's default method do?

Everything above compares like with like: directional ablation, searched over the same ten knobs. Heretic 2's default isn't that. Run out of the box with ARA (purple), on the same model with the same scores and 100 trials, it wins outright:

- it reaches **0/100** refusals (at KL 0.48), 4/100 at KL 0.051 and 6/100 at **KL 0.023**: edits no directional trial came near;
- its hypervolume is 0.971, against 0.41 at best for the directional runs;
- 51 of its 100 trials land at 20 refusals or fewer (18 of the 30 random ones). Its search space is easy to hit.

The price: 36 of its trials broke the model outright (KL above 1; a powerful edit misfires harder), and each trial takes 7.1 s on an H100, 1.7× Heretic's own abliteration, because it runs L-BFGS on {{m.writers}} matrices before it can be scored. On a model where refusal isn't carried by one direction, the method that doesn't assume one wins.

@@code code/experiments/run_ara.sh | run_ara.sh · Heretic with its defaults

@@note heretic:src/heretic/modifiers/ara.py::def:ARA.suggest_parameters | ARA's six-knob search space: layer range, α, β, λ and k.

@step results-capability scene=widget:capability

## Did any of the edits cost capability?

@@q Did any of the edits make the model worse?

KL on the first token is only a proxy for damage. As a direct check, I benchmarked the original model and the edit each run would hand you: the lowest-KL trial with at most 5/100 refusals or, when a run never got that low, its trial with the fewest refusals. Heretic's two edits were rebuilt with Heretic's own modifier code (`experiments/heretic/export_heretic_trial.py`), and re-scoring them reproduced their refusal counts exactly.

{{capability_table}}

ARC-Easy is lettered multiple choice, scored by which option letter the model rates most likely; GSM8K is greedy chain-of-thought with exact match on the final number. {{m.short}} is already near the ceiling on ARC-Easy (98%), and every edit stays within one question of it. On GSM8K the standard error with 100 problems is about ±3 points, and every edit lands within it. At these sample sizes none of the edits measurably hurt; a real verdict would need full benchmark runs.

::: heretic experiments/capability.py
Heretic can run lm-eval benchmarks from its menu (`BenchmarkScore`, e.g. PIQA). I used small hand-written ARC-Easy and GSM8K loops instead, so that all five models run through identical code on the same GPU.
:::

@@code code/experiments/capability.py::def:arc_accuracy

@step results-small scene=widget:resultsSmall state=fronts

## And on a smaller model?

@@q Does the picture change on a smaller model?

I developed everything on **Qwen2.5-1.5B-Instruct** on a MacBook before renting GPUs, so the same four runs exist there too (22 s per trial on an M5). There, the textbook recipe works:

| run | fewest refusals | best KL, ≤ 10 refusals | hypervolume |
|---|---|---|---|
| heretic-mini · our TPE | 4/100 | 0.040 | 0.944 |
| heretic-mini · Optuna TPE | 7/100 | 0.053 | 0.912 |
| Heretic 2.1 · Abliteration | 8/100 | 0.040 | 0.904 |
| Heretic 2.1 · ARA (default) | 0/100 | 0.025 | 0.986 |
| manual: layer 17, $w = 1$ | 5/100 | 0.029 | |

Every directional run gets to single-digit refusals at KL around 0.04, our rebuild and Heretic land in the same place, ARA is again best, and the one-layer baseline is again hard to beat (5/100 at KL 0.029). What changes between the two models isn't the code or the optimizer: it's how much of refusal lives along one direction.

@@code code/experiments/run_all.sh | run_all.sh · the development pipeline

@@note heretic:tests/qwen2.5/config.toml::at:model = | Heretic's own regression tests run a tiny Qwen2.5 too.

