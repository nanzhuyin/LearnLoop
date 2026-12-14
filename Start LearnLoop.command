#!/bin/bash
set -e
cd -- "$(dirname -- "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

if ! command -v node >/dev/null 2>&1 && [[ -r "$HOME/.nvm/nvm.sh" ]]; then
  . "$HOME/.nvm/nvm.sh"
  nvm use --silent default >/dev/null 2>&1 || nvm use --silent 22 >/dev/null 2>&1 || true
fi
if ! command -v node >/dev/null 2>&1 || ! node -e 'require("node:sqlite")' >/dev/null 2>&1; then
  printf 'LearnLoop requires Node.js 22.13 or later.\n'
  read -r -p 'Press Return to close. ' _
  exit 1
fi

learnloop_port=${LEARNLOOP_PORT:-7030}
learnloop_url="http://127.0.0.1:${learnloop_port}"
if curl -fsS --max-time 3 "$learnloop_url/api/config" 2>/dev/null | grep -q '"runtime":"local"'; then
  open "$learnloop_url/"
  exit 0
fi

learnloop_server_pid=
learnloop_ollama_pid=
cleanup_learnloop() {
  if [[ -n "$learnloop_server_pid" ]]; then kill "$learnloop_server_pid" 2>/dev/null || true; fi
  if [[ -n "$learnloop_ollama_pid" ]]; then kill "$learnloop_ollama_pid" 2>/dev/null || true; fi
}
trap cleanup_learnloop EXIT
trap 'exit 0' INT TERM

if ! curl -fsS --max-time 3 "${LEARNLOOP_OLLAMA_URL:-http://127.0.0.1:11434}/api/tags" >/dev/null 2>&1 &&
   [[ -z "${LEARNLOOP_OLLAMA_URL:-}" ]] && command -v ollama >/dev/null 2>&1; then
  mkdir -p data
  ollama serve >data/ollama.log 2>&1 &
  learnloop_ollama_pid=$!
fi

node --env-file-if-exists=.env dist-server/server.mjs &
learnloop_server_pid=$!
for (( attempt=0; attempt<35; attempt++ )); do
  if curl -fsS --max-time 2 "$learnloop_url/" >/dev/null 2>&1; then
    open "$learnloop_url/"
    printf 'Keep this window open while using LearnLoop. Press Ctrl+C to stop.\n'
    wait "$learnloop_server_pid"
    exit 0
  fi
  if ! kill -0 "$learnloop_server_pid" 2>/dev/null; then break; fi
  sleep 0.2
done
printf 'LearnLoop did not start. Check the error above.\n'
read -r -p 'Press Return to close. ' _
exit 1
