#!/usr/bin/env bash
set -euo pipefail
project="$(cd "$(dirname "$0")/.." && pwd)"
harness="${DSH_SOURCE:-$(dirname "$project")/deepseek-harness}"
test -f "$harness/packages/core/tools/lib/index.js"
mkdir -p "$project/node_modules/@deepseek-ai" "$project/node_modules/@types" "$project/.local"
for pair in 'cordis:vendor/cordis' 'dsh-tools:packages/core/tools' 'dsh-system-prompt:packages/core/system-prompt'; do
  name="${pair%%:*}"
  target="$harness/${pair#*:}"
  link="$project/node_modules/@deepseek-ai/$name"
  if [ ! -e "$link" ] && [ ! -L "$link" ]; then ln -s "$target" "$link"; fi
done
types="$harness/node_modules/.pnpm/@types+node@24.13.3/node_modules/@types/node"
test -d "$types"
if [ ! -e "$project/node_modules/@types/node" ]; then ln -s "$types" "$project/node_modules/@types/node"; fi
python3 - "$project" "$harness" <<'PY'
import json, pathlib, sys
project,harness=map(pathlib.Path,sys.argv[1:])
base=[{'id':'ad-state','name':str(project/'src/plugins/state.ts')},
      {'id':'ad-controller','name':str(project/'src/plugins/controller.ts')},
      {'id':'ad-demo-tools','name':str(project/'src/plugins/tools.ts')}]
knowledge=harness/'experiments/ad-knowledge/src/index.ts'
if knowledge.exists():base.insert(0, {'id':'ad-knowledge','name':str(knowledge)})
for filename,rows in [('cordis.tools.json',base),('cordis.demo.json',base+[{'id':'ad-demo-web','name':str(project/'src/plugins/web.ts')}])]:
 (project/'.local'/filename).write_text(json.dumps([{'insert':rows}],ensure_ascii=False,indent=2)+'\n')
print('Local DSH runtime links and absolute-path overlays ready.')
PY
