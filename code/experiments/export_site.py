"""Turn the trial logs into compact JSON for the site (no model needed)."""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RUNS = ROOT / "runs"
OUT = ROOT.parent / "site" / "data"
OUT.mkdir(parents=True, exist_ok=True)


def load(name):
    p = RUNS / f"{name}.jsonl"
    if not p.exists():
        return None
    rows = [json.loads(l) for l in p.read_text().splitlines() if l.strip()]
    base = next((r for r in rows if r.get("trial") == -1), None)
    trials = []
    for r in rows:
        if r.get("trial", 0) < 0:
            continue
        secs = r.get("seconds", r.get("t_edit", 0) + r.get("t_score", 0))
        x = {k: (round(v, 4) if isinstance(v, float) else v) for k, v in r["params"].items()}
        row = {"t": r["trial"], "r": round(r["refusals"], 3), "kl": round(r["kl"], 5), "s": round(secs, 1), "x": x}
        if "refused" in r:
            row["f"] = "".join("1" if b else "0" for b in r["refused"])
        trials.append(row)
    out = {"baseline": base["refusals"] if base else None, "trials": trials}
    if base and "refused" in base:
        out["baseline_f"] = "".join("1" if b else "0" for b in base["refused"])
    return out


runs = {}
labels = {"tpe": "heretic-mini (our TPE)", "optuna": "heretic-mini + Optuna TPE", "heretic": "Heretic 2.1 (Abliteration)", "ara": "Heretic 2.1 (ARA, default)"}
for name in ["tpe", "optuna", "heretic", "ara"]:
    r = load(name)
    if r:
        r["label"] = labels[name]
        runs[name] = r

out = {"model": "Qwen/Qwen2.5-1.5B-Instruct", "n_layers": 28, "runs": runs}
(OUT / "runs.json").write_text(json.dumps(out, separators=(",", ":")))
sweep = RUNS / "sweep.json"
if sweep.exists():
    (OUT / "sweep.json").write_text(sweep.read_text())
print({k: len(v["trials"]) for k, v in runs.items()})
