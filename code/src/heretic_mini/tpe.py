"""Step 6: a multi-objective, multivariate Tree-structured Parzen Estimator, from scratch.

One round of TPE:

  1. split the finished trials into a small "good" set and a "bad" rest
     (single objective: the best gamma-fraction; two objectives: by Pareto rank,
     ties on the boundary front broken by hypervolume contribution)
  2. fit a kernel density to each set: l(x) on the good trials, g(x) on the bad ones
  3. draw n_candidates points from l(x)
  4. return the candidate with the largest l(x) / g(x)

Step 4 is the whole trick. Bergstra et al. (2011) show that, with the split at the
gamma-quantile, expected improvement is a monotone function of l(x)/g(x).
"""

from __future__ import annotations

import math

import torch

from .search import Categorical, Float, Param

SQRT2 = math.sqrt(2.0)


# ---------------------------------------------------------------- Pareto machinery


def dominates(a, b) -> bool:
    return all(x <= y for x, y in zip(a, b)) and any(x < y for x, y in zip(a, b))


def nondominated_sort(Y: list[tuple]) -> list[list[int]]:
    """Peel Y into fronts: front 0 is the Pareto front, front 1 is what's left's front, ..."""
    remaining = set(range(len(Y)))
    fronts = []
    while remaining:
        front = [i for i in remaining if not any(dominates(Y[j], Y[i]) for j in remaining if j != i)]
        fronts.append(sorted(front))
        remaining -= set(front)
    return fronts


def hypervolume_2d(points: list[tuple], ref: tuple) -> float:
    """Area dominated by `points` and bounded by `ref` (both objectives minimized)."""
    pts = sorted(p for p in points if p[0] < ref[0] and p[1] < ref[1])
    area, best_y = 0.0, ref[1]
    for x, y in pts:
        if y < best_y:
            area += (ref[0] - x) * (best_y - y)
            best_y = y
    return area


def split_good_bad(Y: list[tuple], n_good: int) -> tuple[list[int], list[int]]:
    if len(Y[0]) == 1:
        order = sorted(range(len(Y)), key=lambda i: Y[i][0])
        return order[:n_good], order[n_good:]

    good: list[int] = []
    for front in nondominated_sort(Y):
        if len(good) + len(front) <= n_good:
            good += front
            continue
        # The boundary front doesn't fit: keep the members that add the most
        # hypervolume, greedily (hypervolume subset selection).
        worst = [max(y[k] for y in Y) for k in range(2)]
        ref = tuple(w * 1.1 if w > 0 else w * 0.9 + 1e-9 for w in worst)
        chosen: list[int] = []
        candidates = list(front)
        while len(good) + len(chosen) < n_good:
            base = hypervolume_2d([Y[i] for i in chosen], ref)
            gain = [hypervolume_2d([Y[i] for i in chosen + [c]], ref) - base for c in candidates]
            pick = candidates.pop(max(range(len(candidates)), key=gain.__getitem__))
            chosen.append(pick)
        good += chosen
        break
    bad = [i for i in range(len(Y)) if i not in set(good)]
    return good, bad


# ---------------------------------------------------------------- Parzen estimator


def _phi(z):  # standard normal CDF
    return 0.5 * (1 + torch.erf(z / SQRT2))


class Parzen:
    """A mixture of product kernels on the unit cube (plus categorical dims).

    Every observation contributes one kernel. A wide "prior" kernel centred on the
    middle of the space keeps the density from collapsing onto a few points.
    """

    def __init__(self, U: torch.Tensor, C: torch.Tensor, n_choices: list[int], multivariate: bool = True):
        n, d = U.shape
        self.multivariate = multivariate
        # Observations + one prior kernel.
        self.mu = torch.cat([U, torch.full((1, d), 0.5, dtype=U.dtype)])
        sigma = 0.2 * max(n, 1) ** (-1.0 / (d + 4))  # Scott-style rule (Optuna 4.x)
        min_sigma = 1.0 / min(100.0, 1.0 + n + 1)  # "magic clip"
        self.sigma = torch.full_like(self.mu, max(sigma, min_sigma))
        self.sigma[-1] = 1.0  # the prior is wide
        self.log_w = torch.full((n + 1,), -math.log(n + 1), dtype=U.dtype)  # uniform weights
        # Categorical kernels: most mass on the observed choice, a little everywhere.
        self.cat_logp = []
        for j, k in enumerate(n_choices):
            eps = 1.0 / (n + 1)
            p = torch.full((n + 1, k), eps, dtype=U.dtype)
            if n:
                p[torch.arange(n), C[:, j]] += 1.0
            p[-1] = 1.0  # prior: uniform
            self.cat_logp.append((p / p.sum(1, keepdim=True)).log())

    def _log_kernels(self, X: torch.Tensor, Cx: torch.Tensor) -> torch.Tensor:
        """log k_i(x) per candidate, kernel and dimension: (m, n+1, d_total)."""
        mu, s = self.mu[None], self.sigma[None]
        x = X[:, None, :]
        z = (x - mu) / s
        # Truncated normal on [0, 1].
        log_norm = torch.log(_phi((1 - mu) / s) - _phi(-mu / s)).clamp_min(-1e9)
        log_k = -0.5 * z**2 - torch.log(s * math.sqrt(2 * math.pi)) - log_norm
        # lp[:, c] is every kernel's log-probability of choice c: (n+1, m) -> (m, n+1, 1)
        cats = [lp[:, Cx[:, j]].T[:, :, None] for j, lp in enumerate(self.cat_logp)]
        return torch.cat([log_k] + cats, dim=2) if cats else log_k

    def log_pdf(self, X: torch.Tensor, Cx: torch.Tensor) -> torch.Tensor:
        lk = self._log_kernels(X, Cx)
        if self.multivariate:  # one product kernel per observation
            return torch.logsumexp(self.log_w[None] + lk.sum(2), dim=1)
        # univariate: an independent 1-D mixture per dimension, multiplied together
        return torch.logsumexp(self.log_w[None, :, None] + lk, dim=1).sum(1)

    def sample(self, m: int, gen: torch.Generator) -> tuple[torch.Tensor, torch.Tensor]:
        n1, d = self.mu.shape
        if self.multivariate:
            idx = torch.multinomial(self.log_w.exp(), m, replacement=True, generator=gen)
            idx = idx[:, None].expand(m, d)
        else:
            idx = torch.multinomial(self.log_w.exp(), m * d, replacement=True, generator=gen).view(m, d)
        mu = self.mu.gather(0, idx)
        s = self.sigma.gather(0, idx)
        # Inverse-CDF sampling of a normal truncated to [0, 1].
        lo, hi = _phi(-mu / s), _phi((1 - mu) / s)
        u = lo + torch.rand(m, d, dtype=mu.dtype, generator=gen) * (hi - lo)
        X = (mu + s * SQRT2 * torch.erfinv(2 * u.clamp(1e-12, 1 - 1e-12) - 1)).clamp(0, 1)
        Cx = []
        for lp in self.cat_logp:
            k = torch.multinomial(self.log_w.exp(), m, replacement=True, generator=gen)
            Cx.append(torch.multinomial(lp[k].exp(), 1, generator=gen).squeeze(1))
        Cx = torch.stack(Cx, 1) if Cx else torch.zeros(m, 0, dtype=torch.long)
        return X, Cx


# ---------------------------------------------------------------- the sampler


class TPE:
    def __init__(self, space: list[Param], n_startup: int = 30, n_candidates: int = 128,
                 gamma: float = 0.1, multivariate: bool = True, seed: int = 0):
        self.floats = [p for p in space if isinstance(p, Float)]
        self.cats = [p for p in space if isinstance(p, Categorical)]
        self.n_startup, self.n_candidates = n_startup, n_candidates
        self.gamma, self.multivariate = gamma, multivariate
        self.gen = torch.Generator().manual_seed(seed)
        self.U: list[list[float]] = []  # observations in unit-cube coordinates
        self.C: list[list[int]] = []
        self.Y: list[tuple] = []

    # unit cube <-> parameter values
    def _to_params(self, u, c) -> dict:
        x = {p.name: p.low + float(ui) * (p.high - p.low) for p, ui in zip(self.floats, u)}
        x |= {p.name: p.choices[int(ci)] for p, ci in zip(self.cats, c)}
        return x

    def _from_params(self, x: dict):
        u = [(x[p.name] - p.low) / (p.high - p.low) for p in self.floats]
        c = [p.choices.index(x[p.name]) for p in self.cats]
        return u, c

    def _random(self) -> dict:
        u = torch.rand(len(self.floats), dtype=torch.float64, generator=self.gen)
        c = [int(torch.randint(len(p.choices), (1,), generator=self.gen)) for p in self.cats]
        return self._to_params(u, c)

    def ask(self) -> dict:
        n_choices = [len(p.choices) for p in self.cats]
        if len(self.Y) < self.n_startup:  # pure exploration
            return self._random()
        U = torch.tensor(self.U, dtype=torch.float64)
        C = torch.tensor(self.C, dtype=torch.long).view(len(self.Y), -1)
        n_good = max(1, math.ceil(self.gamma * len(self.Y)))
        good, bad = split_good_bad(self.Y, n_good)
        l = Parzen(U[good], C[good], n_choices, self.multivariate)
        g = Parzen(U[bad], C[bad], n_choices, self.multivariate)

        X, Cx = l.sample(self.n_candidates, self.gen)
        score = l.log_pdf(X, Cx) - g.log_pdf(X, Cx)  # log l(x) - log g(x)
        best = int(score.argmax())
        return self._to_params(X[best], Cx[best])

    def tell(self, x: dict, values: tuple) -> None:
        u, c = self._from_params(x)
        self.U.append(u)
        self.C.append(c)
        self.Y.append(tuple(values))


class RandomSearch(TPE):
    def __init__(self, space, seed: int = 0, **_):
        super().__init__(space, n_startup=10**9, seed=seed)
