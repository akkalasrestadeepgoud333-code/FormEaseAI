#!/usr/bin/env bash
set -euo pipefail

ollama serve &
OLLAMA_PID=$!

for _ in $(seq 1 90); do
  if curl -fsS http://127.0.0.1:11434/api/tags >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

ollama pull "${OLLAMA_MODEL:-llama3.2:3b}"
ollama pull qwen2.5:3b || true

trap 'kill "$OLLAMA_PID" 2>/dev/null || true' EXIT
exec uvicorn backend.main:app --host 0.0.0.0 --port "${PORT:-7860}"
