"""Print the numbers quoted in the results chapter."""
import json, statistics
from pathlib import Path
from heretic_mini.tpe import nondominated_sort, hypervolume_2d

R = Path(__file__).resolve().parents[1] / "runs"
for name in ["tpe", "optuna", "heretic", "ara"]:
    p = R / f"{name}.jsonl"
    if not p.exists():
        continue
    rows = [json.loads(l) for l in p.read_text().splitlines() if l.strip()]
    rows = [r for r in rows if r.get("trial", 0) >= 0]
    pts = [(r["refusals"], r["kl"]) for r in rows]
    front = sorted([rows[i] for i in nondominated_sort(pts)[0]], key=lambda r: r["refusals"])
    best = lambda c: min((r["kl"] for r in rows if r["refusals"] <= c + 1e-9), default=None)
    hv = hypervolume_2d([(min(k, 1.0), r) for r, k in pts], (1.0, 1.0))
    secs = [r.get("seconds", r.get("t_edit", 0) + r.get("t_score", 0)) for r in rows]
    first = lambda c: next((r["trial"] for r in rows if r["refusals"] <= c + 1e-9), None)
    print(f"{name}: n={len(rows)} minR={min(p[0] for p in pts):.2f} KL@<=5={best(0.05)} KL@<=10={best(0.10)} HV={hv:.4f} median_s={statistics.median(secs):.1f} first<=5 trial={first(0.05)}")
    print("   front:", [(r['trial'], r['refusals'], round(r['kl'], 4)) for r in front])
