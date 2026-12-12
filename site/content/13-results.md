@chapter results "Mine vs Heretic" number=13 chip="Results" tone=bad short="Results"

@step results scene=widget:results state=fronts

## Same model, same prompts, 100 trials each

Every run uses {{m.short}} and the same:

- datasets and splits (`train[:400]` for directions, `test[:100]` for scoring), system prompt, refusal markers, and greedy 100-token generations;
- search space, with identical parameters and ranges;
- budget: 100 trials, the first 30 random, `n_ei_candidates = 128`, multivariate kernels.

What differs:

- **heretic-mini · our TPE**: every line written for this post.
- **heretic-mini · Optuna TPE**: our code with Optuna 5.0's `TPESampler` swapped in, to isolate the optimizer.
- **Heretic 2.1 · Abliteration**: `pip install heretic-llm==2.1.0`, with projected directions and row normalization off so the edit is the same plain ablation.
- **Heretic 2.1 · ARA (default)**: Heretic out of the box. Its default edit, ARA, has its own six-knob search space but the same scores and budget.

Each run used one H100.

@step results-parity scene=widget:parity state=r

## Does the rebuild match Heretic?

With the same seed, Heretic and our code with Optuna's sampler draw the **same parameters** for 31 trials, until small score differences send their histories apart. On those trials refusals match exactly in 22 and never differ by more than 2/100, and KL agrees to a median relative difference of 2.8%: gaps that fit different batch sizes, LoRA layers versus hooks, and bfloat16 arithmetic.

The rebuild computes what Heretic computes, so any gap between the directional runs below comes from the search.

@step results-numbers scene=widget:results state=fronts

## Directional search barely works here

All four runs use seed 0.

| run | fewest refusals | KL there | hypervolume | median trial |
|---|---|---|---|---|
| heretic-mini · our TPE | 40/100 | 0.54 | 0.409 | 5.8 s |
| heretic-mini · Optuna TPE | 85/100 | 0.51 | 0.125 | 5.8 s |
| Heretic 2.1 · Abliteration | 86/100 | 0.19 | 0.129 | 4.1 s |
| Heretic 2.1 · ARA (default) | **0/100** | 0.48 | **0.971** | 7.1 s |
| manual: layer 15, $w = 1$ | 11/100 | 0.49 | | |

Heretic's abliteration run stalls next to our code with Optuna's sampler, and our TPE, though better, stays far from ARA, Heretic's default.

@step results-progress scene=widget:results state=progress

## Does the optimizer help?

In the random phase the curves are luck. After it ours climbs in jumps (none of its 30 random trials got below 93/100; four TPE trials got below 50), while the Optuna-sampled runs stay flat: TPE never improved on their random-phase best.

To check whether our sampler was luckier, I ran both with seeds 1 and 2:

| sampler | seed 0 | seed 1 | seed 2 | hypervolume (0 / 1 / 2) |
|---|---|---|---|---|
| our TPE | 40/100 | 55/100 | **30/100** | 0.41 / 0.36 / 0.62 |
| Optuna 5.0 TPE | 85/100 | 60/100 | 66/100 | 0.13 / 0.25 / 0.26 |

The seed columns are the fewest refusals reached in 100 trials. Our TPE came out ahead on every seed, but three seeds can't say which difference between the samplers matters. The spread matters more: depending on the seed, the same sampler ends anywhere from 30 to 55 refusals, so neither reliably finds the narrow region where directional ablation works.

@step results-why scene=widget:results state=tpe

## Why the search misses on this model

The layer sweep found only blocks **15, 16 and 19** useful on {{m.short}}, and their neighbours almost useless. Heretic's search space makes that narrow target hard to hit:

- `direction_index` covers blocks 14 to 31.5, so a random global draw lands on 15 to 16.9 only about one time in nine, and half of all draws are "per layer" anyway;
- `max_weight_position` is at least $0.6L = 21$, so no tent can *peak* where the useful directions live, only reach back to them with a wide half-width;
- none of the 30 random trials in either Optuna-sampled run got below 85/100, so TPE had no "good" region to exploit; both runs spent their remaining trials lowering KL among bad edits, and 91 of their 100 trials ended up "per layer".

Our sampler happened to start elsewhere: its best trial (40/100) uses per-layer directions and an attention tent wide enough to reach down to block 4.

@step results-baseline scene=widget:results state=baseline

## The baseline beats directional search

One evaluation, chosen after a 36-trial sweep, beats every directional trial any optimizer found: block 15's direction at $w = 1$ on every writer in every block (11/100). It sits inside Heretic's space, but only at a corner: global direction index 15, both tents peaking at the lowest allowed position ($0.6L$) with the widest allowed half-width ($0.6L$), and $w_{\min} = w_{\max} = 1$. Random search almost never lands on corners, and TPE only goes where earlier trials point.

So seed the search with the obvious baseline; Optuna's `study.enqueue_trial` makes that one line. A search space also encodes a prior, here that refusal is edited best in the upper 40% of the network; on {{m.short}} that prior is wrong, and no optimizer can recover what the space leaves out.

@step results-ara scene=widget:results state=ara

## Heretic's default: ARA

ARA (purple) wins outright with the same scores and budget: **0/100** refusals at KL 0.48, and 6/100 at **KL 0.023**. The cost: 36 of its 100 trials broke the model (KL above 1), and each trial takes 1.7× as long.

@step results-capability scene=widget:capability

## Did any of the edits cost capability?

KL on the first token is only a proxy for damage, so I benchmarked the original model and the edit each run would hand you: its lowest-KL trial with at most 5/100 refusals, or else its fewest-refusal trial. Heretic's two edits were rebuilt with its own modifier code, and re-scoring them reproduced their refusal counts exactly.

ARC-Easy is near its ceiling and no edit moves it by more than one question; on GSM8K every edit lands within the standard error of about ±3 points for 100 problems. At these sample sizes no edit measurably hurt; a real verdict would need full benchmark runs.

I used small ARC-Easy and GSM8K loops so all five models run through identical code on the same GPU.

@step results-small scene=widget:resultsSmall state=fronts

## On a smaller model, the recipe works

I ran the same four runs on **Qwen2.5-1.5B-Instruct**, the model I developed on.

| run | fewest refusals | best KL, ≤ 10 refusals | hypervolume |
|---|---|---|---|
| heretic-mini · our TPE | 4/100 | 0.040 | 0.944 |
| heretic-mini · Optuna TPE | 7/100 | 0.053 | 0.912 |
| Heretic 2.1 · Abliteration | 8/100 | 0.040 | 0.904 |
| Heretic 2.1 · ARA (default) | 0/100 | 0.025 | 0.986 |
| manual: layer 17, $w = 1$ | 5/100 | 0.029 | |

Here every directional run reaches single-digit refusals and the rebuild lands where Heretic does. The difference between the two models is how much of refusal lives along one direction.

The search stands in for the layer sweep you would otherwise run by hand: on the smaller model it finds edits about as good as the best manual one, and on the larger one it can only find what its space allows.
