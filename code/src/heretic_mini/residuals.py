"""Step 1 and 2: read the residual stream, find the refusal direction."""

from __future__ import annotations

import torch
import torch.nn.functional as F
from torch import Tensor

from .data import batches, encode


@torch.no_grad()
def last_token_residuals(model, tok, prompts: list[str], batch_size: int = 32) -> Tensor:
    """Residual stream at the last prompt token, for every layer.

    Returns a float32 tensor of shape (prompt, layer + 1, d_model).
    Index 0 is the embedding output; index l + 1 is the output of block l.
    """
    out = []
    for batch in batches(prompts, batch_size):
        enc = encode(tok, batch, model.device)
        hidden = model(**enc, output_hidden_states=True).hidden_states  # L+1 x (B, T, d)
        out.append(torch.stack([h[:, -1, :] for h in hidden], dim=1).float().cpu())
    return torch.cat(out)


def refusal_directions(good: Tensor, bad: Tensor) -> Tensor:
    """Difference of means, one unit vector per layer: (layer + 1, d_model)."""
    return F.normalize(bad.mean(dim=0) - good.mean(dim=0), dim=-1)


def project_out_good(directions: Tensor, good: Tensor) -> Tensor:
    """'Projected abliteration' (grimjim): drop the part of r that points along the
    harmless mean, so ablation removes refusal without pushing away from compliance."""
    g = F.normalize(good.mean(dim=0), dim=-1)
    r = directions - (directions * g).sum(-1, keepdim=True) * g
    return F.normalize(r, dim=-1)


def interpolate(directions: Tensor, index: float) -> Tensor:
    """A *fractional* layer index: lerp between neighbouring layers' directions.

    `index` counts transformer blocks (0 = first block), so it is shifted by one
    to skip the embedding row of `directions`.
    """
    i = int(index) + 1
    frac = (index + 1) - i
    if frac == 0 or i + 1 >= len(directions):
        return directions[i]
    return F.normalize(directions[i].lerp(directions[i + 1], frac), dim=-1)
