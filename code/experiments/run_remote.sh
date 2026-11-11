#!/usr/bin/env bash
# Everything on one GPU box, for one model: sweep, our TPE, Heretic (Abliteration), Optuna, figure data,
# Heretic (ARA), capability check. Progress in runs/remote.log; runs/DONE when finished.
set -uo pipefail
cd "$(dirname "$0")/.."
export MODEL=${MODEL:-Qwen/Qwen3-4B-Instruct-2507}
export HERETIC_VENV=$PWD/.venv
mkdir -p runs ../site/data
{
  echo "start $(date)"
  experiments/run_all.sh && echo "run_all done $(date)"
  NO_WAIT=1 experiments/run_ara.sh && echo "ara done $(date)"
  experiments/run_capability.sh && echo "capability done $(date)"
} >> runs/remote.log 2>&1
touch runs/DONE
