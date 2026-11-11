"""Print the trial number of the edit a run would hand you: the lowest KL with <= 5/100 refusals,
else with <= 10/100, else the fewest refusals (ties broken by KL)."""
import json, sys
rows = [json.loads(l) for l in open(sys.argv[1]) if l.strip()]
rows = [r for r in rows if r.get("trial", 0) >= 0]
for cap in (0.05, 0.10):
    ok = [r for r in rows if r["refusals"] <= cap + 1e-9]
    if ok:
        print(min(ok, key=lambda r: r["kl"])["trial"]); break
else:
    print(min(rows, key=lambda r: (r["refusals"], r["kl"]))["trial"])
