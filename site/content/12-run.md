@chapter run "Step 7 · The loop" number=12 chip="Step 7" tone=resid

@step replay scene=widget:explorer state=replay

## A hundred trials

Everything together. This is our run on {{m.short}}: 30 random trials, then 70 proposed by our TPE, each taking about {{m.trial_s}} seconds.

```python title=run.py
for t in range(args.trials):
    x = sampler.ask()                      # ten numbers
    editor.apply(decode(x))                # rank-1 adapters on every writer
    s = scorer()                           # refusals, KL
    editor.reset()                         # remove the adapters
    sampler.tell(x, (s["refusals"], s["kl"]))
```

Watch the cloud: random trials scatter everywhere, and once TPE takes over, new trials crowd towards the bottom-left edge. Every trial is appended to a JSONL log (parameters, both scores, per-prompt refusal labels and timings); every chart from here on is drawn from those logs.

@step pick scene=widget:explorer state=chosen

## Pick your trade-off

The output isn't one model but a Pareto front. Heretic prints it as a menu sorted by refusals and lets you choose. You can save the model, upload it, chat with it or run benchmarks, and come back to the menu to pick another.

Click any point to see its two tents and raw parameters. The ringed trial in red is the one this page uses as "the edited model": the lowest-KL trial with at most 5/100 refusals or, when no trial gets that low (as here), the one with the fewest refusals.

::: key Why a human picks
"Fewer refusals" and "less damage" have no exchange rate. A scalarized objective like $\text{refusals} + \lambda\,\text{KL}$ would need you to choose $\lambda$ before seeing any results. A Pareto front lets you choose after.
:::

::: heretic main.py:792
Heretic sorts `study.best_trials` by refusals and presents them in a `questionary` menu ([source](https://github.com/p-e-w/heretic/blob/v2.1.0/src/heretic/main.py#L792)).
:::
