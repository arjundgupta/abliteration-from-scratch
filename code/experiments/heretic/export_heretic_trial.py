"""Run inside the Heretic 2.1 venv. Rebuilds one finished trial with Heretic's own modifier code
(directions, LoRA edit, merge) and saves the merged model, without the interactive menu.

usage: HERETIC_CONFIG_FILE=<config.toml> python export_heretic_trial.py <journal.jsonl> <trial number> <out dir>
"""
import sys

journal, number, out = sys.argv[1], int(sys.argv[2]), sys.argv[3]
sys.argv = [sys.argv[0]]  # Heretic's Settings also parses the command line

import optuna
from optuna.storages import JournalStorage
from optuna.storages.journal import JournalFileBackend

from heretic.config import Settings
from heretic.evaluator import Evaluator
from heretic.model import Model
from heretic.modifier import load_and_init_modifiers
from heretic.plugin import Context

study = optuna.load_study(study_name="heretic", storage=JournalStorage(JournalFileBackend(journal)))
trial = next(t for t in study.trials if t.number == number)
print("trial", number, "values", trial.values)

settings = Settings()
settings.batch_size = 128  # what Heretic's own benchmark chose on this machine (main.py does this step)
model = Model(settings)
evaluator = Evaluator(settings, model)  # baseline scores from the unedited model
modifier = load_and_init_modifiers(settings, model)[0].modifier
params = modifier.parameters_class.from_dict(trial.user_attrs["parameters"])
ctx = Context(settings=settings, model=model)
modifier.reset_model(ctx)
modifier.modify_model(ctx, params)

# sanity check: re-score with Heretic's own scorers before saving
for name, score in evaluator.get_scores():
    print("rescored", name, score.value)

merged = model.get_merged_model()
merged.save_pretrained(out)
model.tokenizer.save_pretrained(out)
print("saved", out)
