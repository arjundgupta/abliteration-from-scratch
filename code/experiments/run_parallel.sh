#!/usr/bin/env bash
# The whole pipeline on one 4-GPU box, one independent run per GPU, then figure data and the capability
# check. Expects runs/sweep.json + runs/sweep.pt (the layer sweep) to exist already.
# Progress in runs/parallel.log; runs/DONE when finished.
set -uo pipefail
cd "$(dirname "$0")/.."
export MODEL=${MODEL:-Qwen/Qwen3-4B-Instruct-2507}
export HERETIC_VENV=$PWD/.venv
PY=.venv/bin/python
J=$(echo "$MODEL" | sed "s/[^A-Za-z0-9_-]/--/g").jsonl
mkdir -p runs ../site/data
log() { echo "$* $(date)" >> runs/parallel.log; }
log start
# download once, before four processes race for the same cache
$PY -c "from huggingface_hub import snapshot_download as s; s('$MODEL')
from heretic_mini.data import load_prompts; load_prompts()" >> runs/parallel.log 2>&1
( cd experiments/heretic && sed "s#^model = .*#model = \"$MODEL\"#" config.toml > config.run.toml && sed "s#^model = .*#model = \"$MODEL\"#" config.ara.toml > config.ara.run.toml )

( CUDA_VISIBLE_DEVICES=0 $PY -m heretic_mini.run --model "$MODEL" --sampler tpe --seed 0 --out runs/tpe.jsonl > runs/tpe.log 2>&1; log "tpe done" ) &
( CUDA_VISIBLE_DEVICES=1 $PY -m heretic_mini.run --model "$MODEL" --sampler optuna --seed 0 --out runs/optuna.jsonl > runs/optuna.log 2>&1; log "optuna done" ) &
( cd experiments/heretic && CUDA_VISIBLE_DEVICES=2 HERETIC_CONFIG_FILE=config.run.toml "$HERETIC_VENV/bin/heretic" < /dev/null > ../../runs/heretic.log 2>&1
  cd ../.. && $PY experiments/heretic/export_study.py "experiments/heretic/checkpoints/$J" runs/heretic.jsonl >> runs/parallel.log 2>&1; log "heretic done" ) &
( cd experiments/heretic && CUDA_VISIBLE_DEVICES=3 HERETIC_CONFIG_FILE=config.ara.run.toml "$HERETIC_VENV/bin/heretic" < /dev/null > ../../runs/heretic-ara.log 2>&1
  cd ../.. && $PY experiments/heretic/export_study.py "experiments/heretic/checkpoints-ara/$J" runs/ara.jsonl >> runs/parallel.log 2>&1; log "ara done" ) &
wait
CUDA_VISIBLE_DEVICES=0 $PY experiments/viz.py "$MODEL" > runs/viz.log 2>&1; log "viz done"
CUDA_VISIBLE_DEVICES=0 experiments/run_capability.sh > runs/capability.log 2>&1; log "capability done"
touch runs/DONE
