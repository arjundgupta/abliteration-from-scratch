#!/usr/bin/env bash
# Every number in the blog, in order. ~2.5 h on an M5 MacBook (Qwen2.5-1.5B-Instruct).
# On a Lambda GPU, set MODEL=Qwen/Qwen3-4B-Instruct-2507.
set -euo pipefail
cd "$(dirname "$0")/.."
MODEL=${MODEL:-Qwen/Qwen2.5-1.5B-Instruct}
PY=.venv/bin/python
HERETIC_VENV=${HERETIC_VENV:-$HOME/.venvs/heretic21}
mkdir -p runs
$PY experiments/sweep.py "$MODEL" runs/sweep.json
$PY -m heretic_mini.run --model "$MODEL" --sampler tpe --seed 0 --out runs/tpe.jsonl
( cd experiments/heretic && sed "s#^model = .*#model = \"$MODEL\"#" config.toml > config.run.toml && \
  HERETIC_CONFIG_FILE=config.run.toml "$HERETIC_VENV/bin/heretic" < /dev/null > ../../runs/heretic.log 2>&1 || true )
"$HERETIC_VENV/bin/python" experiments/heretic/export_study.py "experiments/heretic/checkpoints/$(echo "$MODEL" | sed "s/[^A-Za-z0-9_-]/--/g").jsonl" runs/heretic.jsonl
$PY -m heretic_mini.run --model "$MODEL" --sampler optuna --seed 0 --out runs/optuna.jsonl
$PY experiments/viz.py "$MODEL"
