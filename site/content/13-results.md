@chapter results "Mine vs Heretic" number=13 chip="Results" tone=bad

@step results scene=widget:results state=fronts

## Same model, same prompts, 100 trials each

Time for the comparison. Every run below uses Qwen2.5-1.5B-Instruct and has the same:

- datasets and splits (`train[:400]` for directions, `test[:100]` for scoring), system prompt, refusal markers, and greedy 100-token generations;
- search space, with identical parameters and ranges;
- budget: 100 trials, the first 30 random, `n_ei_candidates = 128`, multivariate kernels.

What differs:

- **heretic-mini · our TPE**: every line written for this post.
- **heretic-mini · Optuna TPE**: our edit and scoring code, with Optuna 5.0's `TPESampler` swapped in. This isolates the optimizer.
- **Heretic 2.1 · Abliteration**: the real thing, `pip install heretic-llm==2.1.0`, with projected directions and row normalization switched off so that the edit is the same plain ablation.
- **Heretic 2.1 · ARA (default)**: Heretic out of the box. A different edit (last chapter) with its own six-knob search space, but the same scores and budget.

The hollow grey circles are the manual baseline from Step 4: one layer's direction, $w = 1$ everywhere.

::: heretic experiments/heretic/config.toml
`modifiers = [Abliteration]`, `orthogonalize_direction = false`, `row_normalization = "none"`, `n_trials = 100`, `n_startup_trials = 30`, `seed = 0`. Heretic picked a batch size of 128 by benchmarking; it found no common response prefix to strip, as expected for a non-reasoning model.
:::

@step results-numbers scene=widget:results state=fronts

## What the numbers say

Recorded results, one seed per run:

| run | fewest refusals | best KL, ≤ 5 refusals | best KL, ≤ 10 refusals | hypervolume | median trial |
|---|---|---|---|---|---|
| heretic-mini · our TPE | 4/100 | 0.041 | 0.040 | 0.944 | 22.2 s |
| heretic-mini · Optuna TPE | 7/100 | none | 0.053 | 0.912 | 21.9 s |
| Heretic 2.1 · Abliteration | 8/100 | none | 0.040 | 0.904 | 18.6 s |
| Heretic 2.1 · ARA (default) | 0/100 | 0.035 | 0.025 | 0.986 | 89.7 s |
| manual: layer 17, $w = 1$ | 5/100 | 0.029 | 0.029 | | 22 s |

Our rebuild lands in the same place as Heretic: both reach about 10/100 refusals at KL 0.04. Ours also reached 4/100 at the same KL, which Heretic's run never did. Swapping Optuna's sampler into our code, with everything else identical, gives a similar front again: 7/100 at best, and KL 0.053 at 10 refusals.

How much of that is skill and how much is luck? Probably mostly luck. Refusals are counted on 100 prompts, so 4 versus 8 is within noise, and I ran one seed per configuration. Heretic's own best trial (8/100) was the *second random trial* of its run. The honest summary is that our ~700 lines reproduce Heretic's behaviour, not that they beat it.

Heretic is faster per trial (18.6 s vs 22.2 s) because it benchmarks and uses a larger generation batch (128 vs our fixed 50).

@step results-progress scene=widget:results state=progress

## Does the optimizer earn its keep?

The progress view plots the hypervolume of each run's front after every trial. In the shaded random phase the curves are pure luck. Ours started unlucky and climbs in steps once TPE takes over. Heretic's and the Optuna run found most of their front by chance in the random phase and improve only slightly afterwards. ARA climbs fastest of all.

A cleaner way to see it, in our run: of the 30 random trials, **none** reached 20 refusals or fewer; the best had 31. Of the 70 TPE trials, **16** did, including every point on the low-refusal end of the front. In Heretic's run the counts are 3 and 8. Random search over Heretic's ranges almost never finds a good edit; the optimizer finds them routinely.

@step results-baseline scene=widget:results state=fronts

## The uncomfortable baseline

Now look at the hollow circle at 5/100, KL 0.029. That is the "manual" edit: layer 17's direction, $w = 1$, on every writer in every block. It beats every trial any of the four runs found at that refusal level (even ARA's best there is 0.035), and it took one evaluation to find once you'd done the sweep (28 evaluations to find it in the first place).

Why doesn't the search find it? The edit is technically in Heretic's space, but only at a corner: a tent peaking at the lowest allowed position (0.6L) with the widest allowed half-width (0.6L), $w_{\min} = w_{\max}$, and both components at exactly 1. TPE rarely lands on corners. Heretic's ranges also encode a prior, from its author's experiments on other models, that the edit should peak in the upper 40% of the stack. On this 1.5B model that prior seems to cost a little.

::: key Lessons
1. Seed the search with the obvious baseline. Optuna's `study.enqueue_trial` makes this one line.
2. A KL gap of 0.03 against 0.04 is a few prompts out of 100 (see the KL histogram in Step 4). Benchmarks, not this metric, should decide between such close edits.
:::

@step results-ara scene=widget:results state=fronts

## And Heretic's actual default?

Everything above compares like with like: directional ablation, searched over the same ten knobs. Heretic 2's default isn't that. Run out of the box with ARA (purple), on the same model with the same scores and 100 trials, it wins clearly:

- it is the only run to reach **0/100** refusals (at KL 0.18), and the only one with points at 1, 2 and 3 refusals;
- at ≤ 5 refusals its best KL is 0.035, close to the manual baseline's 0.029; at ≤ 10 it reaches **0.025**, better than anything else here;
- its hypervolume is 0.986, against 0.90 to 0.94 for every directional run.

It also makes the search easier: 90 of its 100 trials land at 20 refusals or fewer (20 of the 30 random ones), against 16 for our TPE run. The price is time: 89.7 s per trial on the M5, about 4.8× Heretic's own abliteration, because every trial runs L-BFGS on 56 matrices before it can be scored. Thirteen of its trials also broke the model outright (KL above 1). A powerful edit misfires harder.

@step results-capability scene=widget:capability

## Did any of the edits cost capability?

KL on the first token is only a proxy for damage. As a check, I benchmarked the original model and the edit each run would hand you. For our run and Heretic's ARA run that is the lowest-KL edit with at most 5 refusals; Heretic's plain run never got that low, so its edit is the one with 10. Heretic's two edits were rebuilt with Heretic's own modifier code (`experiments/heretic/export_heretic_trial.py`), and re-scoring them reproduced their refusal counts exactly.

{{capability_table}}

With 300 ARC questions the standard error is about ±2.7 points; with 100 GSM8K problems it is about ±5. Every edit lands within that of the original. Ours lost 4 points on GSM8K, while both Heretic edits scored *higher* than the original model. Both are noise at this sample size. At KL around 0.03 to 0.04, none of these edits made the model measurably worse at reasoning or arithmetic. A real verdict would need full benchmark runs and several seeds.

::: heretic experiments/capability.py
Heretic can run lm-eval benchmarks from its menu (`BenchmarkScore`, e.g. PIQA). I used small hand-written ARC-Easy and GSM8K loops instead, so that all five models run through identical code on the M5.
:::
