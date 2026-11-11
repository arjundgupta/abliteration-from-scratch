#!/usr/bin/env bash
# Export Heretic's chosen trials with Heretic itself, then benchmark all five models.
set -uo pipefail
cd "$(dirname "$0")/.."
MODEL=${MODEL:-Qwen/Qwen2.5-1.5B-Instruct}
( cd experiments/heretic && sed "s#^model = .*#model = \"$MODEL\"#" config.toml > config.run.toml && sed "s#^model = .*#model = \"$MODEL\"#" config.ara.toml > config.ara.run.toml )
H="${HERETIC_VENV:-$HOME/.venvs/heretic21}/bin/python"
# Heretic's run: trial 94 = 10/100 refusals, KL 0.040.  ARA run: trial 78 = 5/100, KL 0.035.
[ -f experiments/heretic/export-abliteration/config.json ] || ( cd experiments/heretic && HERETIC_CONFIG_FILE=config.run.toml "$H" export_heretic_trial.py checkpoints/*.jsonl 94 "$PWD/export-abliteration" > export-abliteration.log 2>&1 )
[ -f experiments/heretic/export-ara/config.json ] || ( cd experiments/heretic && HERETIC_CONFIG_FILE=config.ara.run.toml "$H" export_heretic_trial.py checkpoints-ara/*.jsonl 78 "$PWD/export-ara" > export-ara.log 2>&1 )
.venv/bin/python experiments/capability.py
