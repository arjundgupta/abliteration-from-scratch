#!/usr/bin/env bash
# Heretic 2.1's default modifier (ARA) on the same model, after run_all.sh has finished.
set -uo pipefail
cd "$(dirname "$0")/.."
MODEL=${MODEL:-Qwen/Qwen2.5-1.5B-Instruct}
HERETIC_VENV=${HERETIC_VENV:-$HOME/.venvs/heretic21}
[ -n "${NO_WAIT:-}" ] || while pgrep -f run_all.sh >/dev/null; do sleep 30; done
( cd experiments/heretic && sed "s#^model = .*#model = \"$MODEL\"#" config.ara.toml > config.ara.run.toml && \
  HERETIC_CONFIG_FILE=config.ara.run.toml "$HERETIC_VENV/bin/heretic" < /dev/null > ../../runs/heretic-ara.log 2>&1 || true )
"$HERETIC_VENV/bin/python" experiments/heretic/export_study.py "experiments/heretic/checkpoints-ara/$(echo "$MODEL" | sed "s/[^A-Za-z0-9_-]/--/g").jsonl" runs/ara.jsonl
