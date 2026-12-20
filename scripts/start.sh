#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")/.."
if [ -f artifacts/pretrained.zip ]; then .venv/bin/python scripts/weights.py; fi
export PORT="${PORT:-5173}"
export CELLCYCLE_API_PORT="${CELLCYCLE_API_PORT:-8011}"
.venv/bin/python - <<'PY'
import os, socket
ports=[int(os.environ[k]) for k in ('PORT','CELLCYCLE_API_PORT')]
if len(set(ports))!=2:
    raise SystemExit('PORT and CELLCYCLE_API_PORT must be different.')
for port in ports:
    with socket.socket() as sock:
        try:
            sock.bind(('127.0.0.1',port))
        except OSError:
            raise SystemExit(f'Port {port} is busy. Choose a different PORT or CELLCYCLE_API_PORT.')
PY
.venv/bin/python -m uvicorn backend.main:app --host 127.0.0.1 --port "$CELLCYCLE_API_PORT" &
api_pid=$!
trap 'kill "$api_pid" 2>/dev/null || true' EXIT INT TERM
npm --prefix frontend run dev -- --port "${PORT:-5173}" --strictPort
