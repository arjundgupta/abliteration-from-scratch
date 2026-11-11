"""Turn the trial logs into compact JSON for the site (no model needed)."""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RUNS = ROOT / "runs"
OUT = ROOT.parent / "site" / "data"
OUT.mkdir(parents=True, exist_ok=True)


def load(name, runs_dir=None):
    p = (runs_dir or RUNS) / f"{name}.jsonl"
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

MODELS = {
    "Qwen/Qwen3-4B-Instruct-2507": dict(short="Qwen3-4B-Instruct-2507", L=36, d=2560, dff=9728, attn=4096, vocab=151936, hw="one H100 on Lambda", hw_short="one H100"),
    "Qwen/Qwen2.5-1.5B-Instruct": dict(short="Qwen2.5-1.5B-Instruct", L=28, d=1536, dff=8960, attn=1536, vocab=151936, hw="an M5 MacBook (24 GB)", hw_short="one laptop"),
}
model_name = (json.loads(sweep.read_text())["model"] if (sweep := RUNS / "sweep.json").exists() else "Qwen/Qwen2.5-1.5B-Instruct")
m = MODELS[model_name]
secs = sorted(t["s"] for t in runs["tpe"]["trials"]) if "tpe" in runs else [0]
trial_s = round(secs[len(secs) // 2])
raw = [json.loads(l) for l in (RUNS / "tpe.jsonl").read_text().splitlines() if l.strip()] if (RUNS / "tpe.jsonl").exists() else []
edits = sorted(r["t_edit"] for r in raw if "t_edit" in r) or [0]
model = {"name": model_name, **m, "Lm1": m["L"] - 1, "Lp1": m["L"] + 1, "writers": 2 * m["L"], "trial_s": trial_s,
         "edit_ms": round(edits[len(edits) // 2] * 1000), "grid_years": f"{9765625 * trial_s / 31536000:.1f}",
         "resid_mb": round(400 * (m["L"] + 1) * m["d"] * 4 / 1e6)}
(OUT / "model.json").write_text(json.dumps(model, indent=1))
out = {"model": model_name, "n_layers": m["L"], "runs": runs}
(OUT / "runs.json").write_text(json.dumps(out, separators=(",", ":")))
sweep = RUNS / "sweep.json"
if sweep.exists():
    (OUT / "sweep.json").write_text(sweep.read_text())
print({k: len(v["trials"]) for k, v in runs.items()})
