"""Step 3: ablate the direction from the weights that write to the residual stream.

The edit to a writer matrix W (shape d_model x k) is

    W' = W - w * r r^T W          (r is a unit vector, w the ablation weight)

which is a rank-1 update: B = -w r (d_model x 1), A = r^T W (1 x k). Instead of
writing it into W we keep (B, A) as an adapter and add (x A^T) B^T to the module's
output. "Reset the model" then means "remove the adapters": no reload.
"""

from __future__ import annotations

from dataclasses import dataclass

import torch
from torch import Tensor, nn

from .residuals import interpolate

COMPONENTS = ("attn.o_proj", "mlp.down_proj")


def writers(model) -> list[dict[str, nn.Linear]]:
    """For every block, the two matrices whose output is added to the residual stream."""
    return [
        {"attn.o_proj": layer.self_attn.o_proj, "mlp.down_proj": layer.mlp.down_proj}
        for layer in model.model.layers
    ]


@dataclass
class Kernel:
    """How hard to ablate, as a function of layer: a tent around `peak`."""

    max_weight: float
    peak: float  # max_weight_position
    min_weight: float
    width: float  # min_weight_distance

    def __call__(self, layer: int) -> float:
        d = abs(layer - self.peak)
        if d > self.width:
            return 0.0
        return self.max_weight + (d / self.width) * (self.min_weight - self.max_weight)


@dataclass
class AblationParams:
    direction_index: float | None  # None = use each layer's own direction
    kernels: dict[str, Kernel]


def ablate_inplace(W: Tensor, r: Tensor, w: float) -> None:
    """The textbook version (Arditi et al.; Heretic v1): W <- W - w r r^T W."""
    W32 = W.float()
    W.copy_(W32 - w * torch.outer(r, r @ W32))


class RankOneAdapter:
    """y = W x + B (A x), with B = -w r and A = r^T W. Exactly the ablated layer."""

    def __init__(self, module: nn.Linear, r: Tensor, w: float):
        W = module.weight.float()  # (d_model, k)
        r = r.to(W.device, torch.float32)
        self.A = (r @ W).to(module.weight.dtype)  # (k,)
        self.B = (-w * r).to(module.weight.dtype)  # (d_model,)
        self.handle = module.register_forward_hook(self.hook)

    def hook(self, module, inputs, output):
        x = inputs[0]
        return output + (x @ self.A).unsqueeze(-1) * self.B

    def remove(self):
        self.handle.remove()


class Editor:
    """Applies AblationParams to a model and undoes them."""

    def __init__(self, model, directions: Tensor):
        self.model = model
        self.directions = directions  # (layer + 1, d_model), float32
        self.blocks = writers(model)
        self.adapters: list[RankOneAdapter] = []

    def apply(self, p: AblationParams) -> None:
        self.reset()
        shared = None if p.direction_index is None else interpolate(self.directions, p.direction_index)
        for layer, mods in enumerate(self.blocks):
            r = shared if shared is not None else self.directions[layer + 1]
            for name, module in mods.items():
                w = p.kernels[name](layer)
                if w != 0.0:
                    self.adapters.append(RankOneAdapter(module, r, w))

    def reset(self) -> None:
        for a in self.adapters:
            a.remove()
        self.adapters = []


class Steer:
    """Activation addition (the reverse experiment): add alpha * r to the residual
    stream at one layer, at every position. Harmless prompts start getting refused."""

    def __init__(self, model, layer: int, r: Tensor, alpha: float):
        block = model.model.layers[layer]
        self.v = (alpha * r).to(next(model.parameters()).device, next(model.parameters()).dtype)
        self.handle = block.register_forward_hook(self.hook)

    def hook(self, module, inputs, output):
        if isinstance(output, tuple):
            return (output[0] + self.v,) + output[1:]
        return output + self.v

    def remove(self):
        self.handle.remove()
