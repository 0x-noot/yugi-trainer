#!/bin/zsh
set -e

SCRIPT_DIR="${0:A:h}"
cd "$SCRIPT_DIR"

if curl -fsS http://127.0.0.1:5173/ >/dev/null 2>&1; then
  open http://127.0.0.1:5173/#/home
  exit 0
fi

if ! command -v yarn >/dev/null 2>&1; then
  echo "Temple Lab needs Yarn. Install Node.js and Yarn, then run this launcher again."
  read -k 1 "?Press any key to close."
  exit 1
fi

if [[ ! -d node_modules ]]; then
  echo "Preparing Temple Lab for first launch…"
  yarn install --ignore-engines
fi

echo "Starting Temple Lab… Close this window to stop the local app."
yarn dev --host 127.0.0.1 &
SERVER_PID=$!

for _ in {1..80}; do
  if curl -fsS http://127.0.0.1:5173/ >/dev/null 2>&1; then
    open http://127.0.0.1:5173/#/home
    wait "$SERVER_PID"
    exit $?
  fi
  sleep 0.15
done

echo "Temple Lab did not start in time. Review the error above."
kill "$SERVER_PID" >/dev/null 2>&1 || true
read -k 1 "?Press any key to close."
exit 1
