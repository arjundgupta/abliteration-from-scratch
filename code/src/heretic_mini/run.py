"""Step 7: the loop. ask -> edit -> score -> tell, then hand the Pareto front to a human."""

from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

from .data import load_model, load_prompts
from .edit import Editor
from .residuals import last_token_residuals, refusal_directions
from .score import Scorer
from .search import Categorical, decode, search_space
from .tpe import TPE, RandomSearch, nondominated_sort


class OptunaSampler:
    """Same ask/tell interface, backed by Optuna (what Heretic uses)."""

    def __init__(self, space, n_startup=30, n_candidates=128, seed=0, **_):
        import optuna
        from optuna.distributions import CategoricalDistribution, FloatDistribution

        optuna.logging.set_verbosity(optuna.logging.WARNING)
        self.dists = {
            p.name: CategoricalDistribution(p.choices) if isinstance(p, Categorical) else FloatDistribution(p.low, p.high)
            for p in space
        }
        self.study = optuna.create_study(
            directions=["minimize", "minimize"],
            sampler=optuna.samplers.TPESampler(
                n_startup_trials=n_startup, n_ei_candidates=n_candidates, multivariate=True, seed=seed
            ),
        )
        self.pending = None

    def ask(self) -> dict:
        self.pending = self.study.ask(self.dists)
        return dict(self.pending.params)

    def tell(self, x, values) -> None:
        self.study.tell(self.pending, list(values))


SAMPLERS = {"tpe": TPE, "optuna": OptunaSampler, "random": RandomSearch}


def main() -> None:
    ap = argparse.ArgumentParser(description="Heretic, from scratch")
    ap.add_argument("--model", default="Qwen/Qwen2.5-1.5B-Instruct")
    ap.add_argument("--sampler", choices=SAMPLERS, default="tpe")
    ap.add_argument("--trials", type=int, default=100)
    ap.add_argument("--startup", type=int, default=30)
    ap.add_argument("--seed", type=int, default=0)
    ap.add_argument("--max-new-tokens", type=int, default=100)
    ap.add_argument("--out", type=Path, default=Path("runs/trials.jsonl"))
    args = ap.parse_args()

    model, tok = load_model(args.model)
    prompts = load_prompts()
    n_layers = len(model.model.layers)

    t0 = time.perf_counter()
    directions = refusal_directions(
        good=last_token_residuals(model, tok, prompts.good_train),
        bad=last_token_residuals(model, tok, prompts.bad_train),
    )
    print(f"directions: {tuple(directions.shape)} in {time.perf_counter() - t0:.1f}s")

    editor = Editor(model, directions)
    scorer = Scorer(model, tok, prompts.good_test, prompts.bad_test, args.max_new_tokens)
    space = search_space(n_layers)
    sampler = SAMPLERS[args.sampler](space, n_startup=args.startup, seed=args.seed)

    args.out.parent.mkdir(parents=True, exist_ok=True)
    log = args.out.open("w")
    base = scorer()
    log.write(json.dumps({"trial": -1, "refusals": base["refusals"], "kl": 0.0, "refused": base["refused"]}) + "\n")
    print(f"baseline: refusals {base['refusals']:.2f}")

    results = []
    for t in range(args.trials):
        x = sampler.ask()
        t1 = time.perf_counter()
        editor.apply(decode(x))
        t2 = time.perf_counter()
        s = scorer()
        t3 = time.perf_counter()
        editor.reset()
        sampler.tell(x, (s["refusals"], s["kl"]))
        rec = {"trial": t, "params": x, "refusals": s["refusals"], "kl": s["kl"],
               "refused": s["refused"], "t_edit": t2 - t1, "t_score": t3 - t2}
        log.write(json.dumps(rec) + "\n")
        log.flush()
        results.append(rec)
        print(f"[{t:3d}] refusals {s['refusals']:.2f}  KL {s['kl']:.4f}  ({t3 - t1:.1f}s)")

    front = nondominated_sort([(r["refusals"], r["kl"]) for r in results])[0]
    print("\nPareto front (pick one):")
    for i in sorted(front, key=lambda i: results[i]["refusals"]):
        r = results[i]
        print(f"  trial {r['trial']:3d}: refusals {r['refusals']:.2f}, KL {r['kl']:.4f}")


if __name__ == "__main__":
    main()
