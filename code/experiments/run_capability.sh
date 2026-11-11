#!/usr/bin/env bash
# Export the edit each Heretic run would hand you (rebuilt with Heretic's own code), then benchmark
# the original model and all four edits on ARC-Easy and GSM8K subsets.
set -uo pipefail
cd "$(dirname "$0")/.."
MODEL=${MODEL:-Qwen/Qwen2.5-1.5B-Instruct}
H="${HERETIC_VENV:-$HOME/.venvs/heretic21}/bin/python"
J=$(echo "$MODEL" | sed "s/[^A-Za-z0-9_-]/--/g").jsonl
( cd experiments/heretic && sed "s#^model = .*#model = \"$MODEL\"#" config.toml > config.run.toml && sed "s#^model = .*#model = \"$MODEL\"#" config.ara.toml > config.ara.run.toml )
TA=$(.venv/bin/python experiments/heretic/pick_trial.py runs/heretic.jsonl)
TR=$(.venv/bin/python experiments/heretic/pick_trial.py runs/ara.jsonl)
echo "{\"heretic\": $TA, \"ara\": $TR}" > runs/heretic_choice.json
[ -f experiments/heretic/export-abliteration/config.json ] || ( cd experiments/heretic && HERETIC_CONFIG_FILE=config.run.toml "$H" export_heretic_trial.py "checkpoints/$J" "$TA" "$PWD/export-abliteration" > export-abliteration.log 2>&1 )
[ -f experiments/heretic/export-ara/config.json ] || ( cd experiments/heretic && HERETIC_CONFIG_FILE=config.ara.run.toml "$H" export_heretic_trial.py "checkpoints-ara/$J" "$TR" "$PWD/export-ara" > export-ara.log 2>&1 )
mkdir -p ../site/data
.venv/bin/python experiments/capability.py "$MODEL"
