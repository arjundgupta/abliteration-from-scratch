"""Run inside the Heretic venv: dump Heretic's Optuna journal to JSONL like heretic-mini's logs."""
import json, sys
import optuna
from optuna.storages import JournalStorage
from optuna.storages.journal import JournalFileBackend

storage = JournalStorage(JournalFileBackend(sys.argv[1]))
study = optuna.load_study(study_name="heretic", storage=storage)
with open(sys.argv[2], "w") as f:
    for t in study.trials:
        if t.values is None:
            continue
        secs = (t.datetime_complete - t.datetime_start).total_seconds()
        f.write(json.dumps({"trial": t.number, "params": t.params, "refusals": t.values[0], "kl": t.values[1], "seconds": secs}) + "\n")
print("exported", len(study.trials))
