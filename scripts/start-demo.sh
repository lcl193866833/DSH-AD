#!/usr/bin/env bash
set -euo pipefail
project="$(cd "$(dirname "$0")/.." && pwd)"
harness="${DSH_SOURCE:-$(dirname "$project")/deepseek-harness}"
bash "$project/scripts/link-runtime.sh"
key_file="${DSH_AD_API_KEY_FILE:-/tmp/.dshkey}"
if [ -z "${DEEPSEEK_API_KEY:-}" ] && [ -s "$key_file" ]; then
  export DEEPSEEK_API_KEY="$(cat "$key_file")"
fi
cd "$harness"
exec pnpm dsh --profile web --patch "$project/.local/cordis.demo.json" --no-open --port 3100 --host 127.0.0.1
