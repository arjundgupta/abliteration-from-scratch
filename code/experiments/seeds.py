"""Seed spread: our TPE vs Optuna's TPE on the same edit and scores, three seeds each."""
import json
from pathlib import Path
from heretic_mini.tpe import hypervolume_2d

R = Path(__file__).resolve().parents[1] / "runs"
out = {}
for sampler in ["tpe", "optuna"]:
    rows = []
    for seed, f in [(0, f"{sampler}.jsonl"), (1, f"{sampler}_s1.jsonl"), (2, f"{sampler}_s2.jsonl")]:
        t = [json.loads(l) for l in (R / f).read_text().splitlines() if l.strip()]
        t = [r for r in t if r.get("trial", 0) >= 0]
        best = min(t, key=lambda r: (r["refusals"], r["kl"]))
        hv = hypervolume_2d([(r["refusals"], min(r["kl"], 1.0)) for r in t], (1.0, 1.0))
        rows.append({"seed": seed, "n": len(t), "min_r": best["refusals"], "kl": round(best["kl"], 3), "hv": round(hv, 3)})
    out[sampler] = rows
(R.parent.parent / "site" / "data" / "seeds.json").write_text(json.dumps(out, indent=1))
for k, v in out.items():
    print(k, v)
