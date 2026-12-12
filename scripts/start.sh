#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")/.."
if [ -f artifacts/pretrained.zip ]; then .venv/bin/python scripts/weights.py; fi
export CELLCYCLE_API_PORT="${CELLCYCLE_API_PORT:-8011}"
.venv/bin/python -m uvicorn backend.main:app --host 127.0.0.1 --port "$CELLCYCLE_API_PORT" &
api_pid=$!
trap 'kill "$api_pid" 2>/dev/null || true' EXIT INT TERM
npm --prefix frontend run dev -- --port "${PORT:-5173}" --strictPort
