@chapter ablate "Ablating the direction" number=5 chip="Ablate" tone=weight short="Ablate"

@step a1 scene=canvas:ablate focus=a1

## At inference time: a hook

The most direct intervention: whenever a block writes to the stream, [a hook](part:hook) subtracts [the component](part:r-drop) along $\hat r$. It works, but the edit then lives in your inference code, so you can't upload it to the Hub as a model.

@step toy scene=widget:toy state=1

## Ablation strength

Put a strength $w$ in front of the same operation:

$$
x' = x - w\,(\hat r^\top x)\,\hat r \quad\Longrightarrow\quad \hat r^\top x' = (1 - w)\,\hat r^\top x
$$

With $w > 1$ the component passes through zero and out the other side. Removing a direction leaves the model "neutral" along it; overshooting pushes it towards the *opposite* of refusal, which sometimes removes refusals that plain removal leaves.


@step a2 scene=canvas:ablate focus=a2

## Bake it into the weights

Since only `o_proj` and `down_proj` write to the stream, we can project [their outputs](part:w-matrix) instead and store the edit in [the weights themselves](part:w-prime): a permanent change that needs no hooks.

@step a3 scene=canvas:ablate focus=a3

## It's rank one, so reset is free

The edit is [an outer product](part:update) of a column and a row: rank one. So instead of overwriting $W$, we keep the two vectors as [an adapter](part:adapter) beside it, and delete them to try the next trial.

```python title=edit.py
class RankOneAdapter:
    def __init__(self, module, r, w):
        W = module.weight.float()                   # (d, k)
        self.A = (r @ W).to(module.weight.dtype)    # (k,)
        self.B = (-w * r).to(module.weight.dtype)   # (d,)
        self.handle = module.register_forward_hook(self.hook)

    def hook(self, module, inputs, output):
        x = inputs[0]
        return output + (x @ self.A).unsqueeze(-1) * self.B
```

Heretic does the same with LoRA adapters and zeroes them to reset.

@step d3 scene=canvas:direction focus=d3

## Projected abliteration

Part of $\hat r$ points along [the average harmless activation](part:mu-good) itself. Removing [*that* part](part:good-component) also pushes ordinary answers away from where they normally sit, so "projected abliteration" subtracts it from $\hat r$ first.

Heretic turns this on by default (`orthogonalize_direction`) and also offers **MPOA** (norm-preserving abliteration), which rescales each row of the edited matrix back to its original length. We leave both off, so that our comparison with Heretic is plain directional ablation on both sides.
