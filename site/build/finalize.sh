#!/usr/bin/env bash
# Pull the latest experiment logs into site/data, rebuild, and render the social card.
set -euo pipefail
cd "$(dirname "$0")/.."
../code/.venv/bin/python ../code/experiments/export_site.py
node build/build.mjs
# social card: the title step at 1200x630
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars \
  --window-size=1200,630 --virtual-time-budget=8000 --screenshot=src/og.png "http://localhost:8642/#goal" 2>/dev/null || true
cp src/og.png dist/assets/og.png 2>/dev/null || true
