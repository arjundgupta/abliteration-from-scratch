"""Parity: trials where Heretic 2.1 and heretic-mini (with Optuna's sampler, same seed) received
identical parameters, so two independent implementations scored the same edit."""
import json
import statistics
import sys
from pathlib import Path

R = Path(__file__).resolve().parents[1] / "runs" / (sys.argv[1] if len(sys.argv) > 1 else "")


def load(name):
    rows = [json.loads(l) for l in (R / f"{name}.jsonl").read_text().splitlines() if l.strip()]
    return {r["trial"]: r for r in rows if r.get("trial", 0) >= 0}


def same(a, b):
    return all(abs(a[k] - b[k]) < 1e-9 if isinstance(a[k], float) else a[k] == b[k] for k in a)


heretic, mini = load("heretic"), load("optuna")
pairs = [(t, heretic[t], mini[t]) for t in sorted(heretic) if t in mini and same(heretic[t]["params"], mini[t]["params"])]
dr = [abs(h["refusals"] - m["refusals"]) for _, h, m in pairs]
rel = [abs(h["kl"] - m["kl"]) / max(h["kl"], 1e-6) for _, h, m in pairs]
print(f"{len(pairs)} trials with identical parameters; refusals identical in {sum(d == 0 for d in dr)}, max diff {max(dr):.2f}; KL relative diff median {statistics.median(rel):.3f}")
out = {"pairs": [{"t": t, "heretic_r": h["refusals"], "mini_r": m["refusals"], "heretic_kl": round(h["kl"], 4), "mini_kl": round(m["kl"], 4)} for t, h, m in pairs]}
if len(sys.argv) <= 1:
    (Path(__file__).resolve().parents[2] / "site" / "data" / "parity.json").write_text(json.dumps(out))
