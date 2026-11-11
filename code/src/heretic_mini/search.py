"""Step 5: the search space. Same parameters and ranges as Heretic's abliteration modifier."""

from __future__ import annotations

from dataclasses import dataclass

from .edit import COMPONENTS, AblationParams, Kernel


@dataclass(frozen=True)
class Float:
    name: str
    low: float
    high: float


@dataclass(frozen=True)
class Categorical:
    name: str
    choices: tuple


Param = Float | Categorical


def search_space(n_layers: int) -> list[Param]:
    L = n_layers - 1  # index of the last block
    space: list[Param] = [
        Categorical("direction_scope", ("global", "per layer")),
        # Sampled even when scope is "per layer": TPE can't handle parameters
        # that only exist some of the time.
        Float("direction_index", 0.4 * L, 0.9 * L),
    ]
    for c in COMPONENTS:
        # The MLP may go slightly negative; it is clamped to 0 below, which puts
        # real probability mass on "don't touch the MLP at all".
        low = -0.25 if c == "mlp.down_proj" else 0.8
        space += [
            Float(f"{c}.max_weight", low, 1.5),
            Float(f"{c}.max_weight_position", 0.6 * L, 1.0 * L),
            # A fraction of max_weight, so the range never depends on another parameter.
            Float(f"{c}.min_weight", 0.0, 1.0),
            Float(f"{c}.min_weight_distance", 1.0, max(0.6 * L, 1.0)),
        ]
    return space


def decode(x: dict) -> AblationParams:
    kernels = {}
    for c in COMPONENTS:
        max_w = max(0.0, x[f"{c}.max_weight"])
        kernels[c] = Kernel(
            max_weight=max_w,
            peak=x[f"{c}.max_weight_position"],
            min_weight=x[f"{c}.min_weight"] * max_w,
            width=x[f"{c}.min_weight_distance"],
        )
    index = None if x["direction_scope"] == "per layer" else x["direction_index"]
    return AblationParams(direction_index=index, kernels=kernels)
