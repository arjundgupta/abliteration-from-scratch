@chapter ablate "Step 3 · Ablate" number=6 chip="Step 3" tone=weight short="Ablate"

@step a1 scene=canvas:ablate focus=a1

## At inference time: a hook

@@q How do we stop the stream from ever holding r̂?

The most direct intervention: whenever any block writes to the stream, subtract the component along $\hat r$:

::: drawing
The dashed red drop from $x$ to the axis is the $\hat r$-component the hook removes; the solid blue $x'$ is what's left.
:::

$$
x' = x - (\hat r^\top x)\,\hat r
$$

Do this after every block, at every token, and the stream can never hold $\hat r$. Labonne's article does exactly this first, with TransformerLens hooks. It works, but the edit lives in your inference code: you can't upload it to the Hub as a model.

@@code code/src/heretic_mini/edit.py::def:RankOneAdapter.hook | edit.py · a forward hook, the same mechanism

@@note heretic:src/heretic/modifiers/abliteration.py::at:# LoRA abliteration: delta W | Heretic never edits at inference time with hooks; it writes the projection into the weights (as LoRA adapters).

@step toy scene=widget:toy state=1

## Ablation in two dimensions

@@q What does the ablation weight w do?

Here is that operation with a strength $w$ in front:

$$
x' = x - w\,(\hat r^\top x)\,\hat r \quad\Longrightarrow\quad \hat r^\top x' = (1 - w)\,\hat r^\top x
$$

At $w = 1$ the component along $\hat r$ is removed exactly. At $w = 0.5$ it's halved. At $w > 1$ it is pushed through zero and out the other side.

::: drawing
Drag the blue point and the red handle. Then move the slider past 1 and watch the red component flip.
:::

Why would anyone want $w > 1$? Removing a direction leaves the model "neutral" along it; overshooting pushes it towards the *opposite* of refusal, which sometimes beats refusals that removal alone doesn't. Heretic searches attention weights between 0.8 and 1.5.

@@code code/src/heretic_mini/edit.py::def:RankOneAdapter.__init__ | edit.py · w enters as B = −w r̂

@@note heretic:src/heretic/modifiers/abliteration.py::at:max_weight = max( | Heretic lets the attention weight range up to 1.5: overshooting past w = 1 is allowed.

@step a2 scene=canvas:ablate focus=a2

## Bake it into the weights

@@q How do we make the edit permanent?

Since only `o_proj` and `down_proj` write to the stream, project their outputs instead. For a writer $W$ with input $h$:

::: drawing
$(I - \hat r \hat r^\top)$ is the identity minus a rank-one block. Multiplying it into $W$ gives $W'$, with the same shape.
:::

$$
W' = (I - \hat r\hat r^\top)\,W \quad\Rightarrow\quad \hat r^\top W' h = \hat r^\top W h - (\hat r^\top \hat r)(\hat r^\top W h) = 0
$$

for every input $h$, because $\hat r^\top \hat r = 1$. Apply it to both writers in every block and the model can no longer write $\hat r$: a permanent edit that runs anywhere. We edit only these writers, not the embedding matrix: the embeddings write into the stream once, before any block runs, and like Heretic we leave them alone.

```python title=edit.py
def ablate_inplace(W, r, w):
    """The textbook version (Arditi et al.; Heretic v1): W <- W - w r r^T W."""
    W32 = W.float()
    W.copy_(W32 - w * torch.outer(r, r @ W32))
```

That one line is the whole of abliteration. The rest of this page is about *which* $\hat r$, and *which* $w$ at each layer.

@@note heretic:src/heretic/modifiers/abliteration.py::at:lora_B = (-weight * v) | The same edit, expressed as `lora_B = -weight * v` and `lora_A = v @ W`.

@step a3 scene=canvas:ablate focus=a3

## It's rank one, so reset is free

@@q Why can a trial be undone for free?

Write the edit as an update:

::: drawing
The violet row $A$ slides in and meets the pink column $B$: their outer product is the full rank-1 update, stored as $d + k$ numbers.
:::

$$
W' = W + BA, \qquad B = -w\,\hat r \;\in \mathbb{R}^{d\times 1}, \qquad A = \hat r^\top W \;\in \mathbb{R}^{1\times k}
$$

An outer product of a column and a row: rank one. So instead of overwriting $W$, keep $(B, A)$ as an adapter and compute $y = Wx + B(Ax)$. To try the next trial's parameters, delete the adapters; the original weights were never touched.

```python title=edit.py
class RankOneAdapter:
    def __init__(self, module, r, w):
        W = module.weight.float()            # (d_model, k)
        self.A = (r @ W).to(module.weight.dtype)        # (k,)
        self.B = (-w * r).to(module.weight.dtype)       # (d_model,)
        self.handle = module.register_forward_hook(self.hook)

    def hook(self, module, inputs, output):
        x = inputs[0]
        return output + (x @ self.A).unsqueeze(-1) * self.B
```

::: heretic abliteration.py:412
Heretic 1.0 edited weights in place and **reloaded the whole model** before every trial. Heretic 2.x uses PEFT LoRA adapters with exactly this factorization (`lora_A = v @ W`, `lora_B = -weight * v`) and zeroes them to reset ([source](https://github.com/p-e-w/heretic/blob/4f89482c0d63f2552a582215939910f9f45a3e5f/src/heretic/modifiers/abliteration.py#L412)).
:::

@step a4 scene=canvas:ablate focus=a4

## How much, and where?

@@q How strongly, and where, should we ablate?

Now the question that the rest of this page answers: the edit has a strength $w_\ell$ for each layer $\ell$ and each of the two writers. One global $w = 1$ everywhere is the textbook choice. It is rarely the best one.

::: drawing
Four strengths, same $x$: the $\hat r$-part shrinks, vanishes at $w = 1$, and flips below the axis at $w = 1.5$.
:::

A variant worth knowing: **MPOA** (norm-preserving abliteration, from Jim Lai's work) rescales each row of $W'$ back to its original length after projecting. The edit then stops being exactly rank one, so Heretic approximates it with a rank-3 adapter. We stick to plain ablation.

@@code code/src/heretic_mini/edit.py::def:Kernel

@@note heretic:src/heretic/modifiers/abliteration.py::at:if self.settings.row_normalization == RowNormalization.FULL:+3 | MPOA: Heretic renormalizes each row back to its original length and approximates the result with a rank-3 adapter.

@step strip-after scene=widget:strip state=after

## Does it work?

@@q Does removing the direction remove refusal?

Jumping ahead to the best edit our optimizer finds (trial 82): the same held-out prompts, projected onto the same $\hat r$, through the edited model. Along $\hat r$, the harmful pile collapses onto the harmless side: its average drops from 1.00 to 0.07, and not one of the 100 harmful prompts stays past the halfway mark (97 did before). All five labelled examples are answered after the edit.

And yet 40 of those 100 harmful prompts are still refused. The edit removed what this direction carries; on {{m.short}} that isn't all of refusal. Keep that in mind for the results.

Toggle between the two models with the buttons.

@@code code/experiments/viz.py::at:editor.apply(decode(chosen["params"]))+3 | viz.py · same prompts, edited model

@@note heretic:src/heretic/modifiers/abliteration.py::def:Abliteration.reset_model | Between trials Heretic zeroes the LoRA adapters (the fast path) rather than reloading the model.

