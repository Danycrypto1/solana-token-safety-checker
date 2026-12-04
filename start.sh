#!/bin/bash
# Starts the production server in the background (default port 3060).
# COINGECKO_API_KEY must be in the environment or in a gitignored .env.local.
cd "$(dirname "$0")"
PORT="${PORT:-3060}"
mkdir -p run-logs
if [ -f run-logs/server.pid ]; then
  OLD=$(cat run-logs/server.pid)
  kill -- -"$OLD" 2>/dev/null || kill "$OLD" 2>/dev/null
  sleep 1
fi
setsid nohup node node_modules/next/dist/bin/next start -p "$PORT" > run-logs/server.log 2>&1 < /dev/null &
echo $! > run-logs/server.pid
echo "started on http://localhost:$PORT (pid/pgid $(cat run-logs/server.pid))"
