#!/usr/bin/env bash
# usage: shot-page.sh <step-id> [width] [height]
W=${2:-1440}; H=${3:-900}
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars --window-size=$W,$H --virtual-time-budget=6000 --screenshot=/tmp/abl-shots/page-$1.png "http://localhost:8642/#$1" 2>/dev/null
echo /tmp/abl-shots/page-$1.png
