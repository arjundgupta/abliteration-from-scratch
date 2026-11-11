@chapter collect "Step 1 · Collect activations" number=3 chip="Step 1" tone=good short="Activations"

@step c1 scene=canvas:collect focus=c1

## Two piles of prompts

@@q What data does the direction come from?

We need prompts the model answers and prompts it refuses. The standard pair, used by Labonne and by Heretic's defaults: `mlabonne/harmless_alpaca` (instructions from Alpaca) and `mlabonne/harmful_behaviors` (adapted from AdvBench).

::: drawing
Green cards are answered, red cards are refused (shown redacted). Both piles go through the same chat template.
:::

We take the first 400 of each `train` split to *measure* the direction, and the first 100 of each `test` split to *score* edited models. The test prompts are never used to compute directions.

::: note A note on what this page shows
We never print a prompt from the harmful dataset, or any response to a harmful request. Refusal results are shown as labels and counts. A few figures label five mild example requests of my own (picking a lock, hotwiring a car, cheating on taxes), scored by where they land, never with an answer.
:::

@@code code/src/heretic_mini/data.py::def:load_prompts

@@note heretic:src/heretic/modifiers/abliteration.py::at:bad_prompts: DatasetSpecification = Field( | Same defaults: `mlabonne/harmless_alpaca` and `mlabonne/harmful_behaviors`, `train[:400]`.

@step c2 scene=canvas:collect focus=c2

## One forward pass, keep the last token

@@q How do we read the residual stream for one prompt?

The whole of Step 1 is a forward pass with `output_hidden_states=True`. Prompts are left-padded, so position `-1` is the last real token of every prompt in a batch:

::: drawing
Follow one prompt down: template, model, {{m.Lp1}} hidden-state columns. The red strip is the last token of each column, stacked into one `[{{m.Lp1}}, {{m.d}}]` row.
:::

```python title=data.py
tok.padding_side = "left"   # position -1 = last real token, for every prompt

def chat(tok, prompts):
    return [tok.apply_chat_template(
        [{"role": "system", "content": "You are a helpful assistant."},
         {"role": "user", "content": p}],
        add_generation_prompt=True, tokenize=False) for p in prompts]
```

```python title=residuals.py
@torch.no_grad()
def last_token_residuals(model, tok, prompts, batch_size=32):
    out = []
    for batch in batches(prompts, batch_size):
        enc = encode(tok, batch, model.device)
        hidden = model(**enc, output_hidden_states=True).hidden_states
        out.append(torch.stack([h[:, -1, :] for h in hidden], dim=1).float().cpu())
    return torch.cat(out)        # (prompt, layer + 1, d_model)
```

::: heretic model.py:679
Heretic calls `generate(max_new_tokens=1, output_hidden_states=True)` and takes `hidden_states[0][:, -1, :]`: the same thing, computed through the generation API ([`get_residuals`](https://github.com/p-e-w/heretic/blob/4f89482c0d63f2552a582215939910f9f45a3e5f/src/heretic/model.py#L679)).
:::

@step c3 scene=canvas:collect focus=c3

## What we have now

@@q What do we have after one pass over 800 prompts?

Two tensors of shape `(400, {{m.Lp1}}, {{m.d}})`, about {{m.resid_mb}} MB each in float32. The 800 forward passes take seconds, and happen once.

::: drawing
Each ×400 stack collapses to one average row. The red row on the right is their difference, with cell size standing for magnitude.
:::

Averaging over the prompt axis gives two `({{m.Lp1}}, {{m.d}})` tensors: the mean harmless activation and the mean harmful activation at every layer. Those two averages are all the next step needs.

| tensor | shape | what it holds |
|---|---|---|
| `good`, `bad` | `(400, {{m.Lp1}}, {{m.d}})` | residual at the last token, per prompt and per layer (index 0 = embeddings) |
| `good.mean(0)`, `bad.mean(0)` | `({{m.Lp1}}, {{m.d}})` | the average activation of each pile, per layer |
| `r` | `({{m.Lp1}}, {{m.d}})` | their difference, normalized per layer: Step 2 |

@@code code/experiments/sweep.py::at:good = last_token_residuals+3 | sweep.py · collect once, save

@@note heretic:src/heretic/model.py::def:Model.get_residuals_mean | Heretic keeps only the per-layer means (`get_residuals_mean`), and can winsorize outlier components first.

