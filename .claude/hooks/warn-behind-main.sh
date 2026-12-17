#!/bin/bash
set -euo pipefail

event_source=$(jq -r '.source // empty' 2>/dev/null || true)
remote=false
if [ "${CLAUDE_CODE_REMOTE:-}" = "true" ]; then
  remote=true
fi

if $remote && [ "$event_source" = startup ]; then
  exit 0
fi

cd "$CLAUDE_PROJECT_DIR"

if ! git fetch -q origin main 2>/dev/null; then
  exit 0
fi

behind=$(git rev-list --count HEAD..origin/main)
if [ "$behind" -eq 0 ]; then
  exit 0
fi

if git merge-base --is-ancestor HEAD origin/main; then
  ctx="作業ツリーが origin/main より ${behind} コミット遅れています。働き方の文書（AGENTS.md、docs/agents/ など）を読む前に、origin/main に合わせてください（作業ブランチなら fast-forward、ブランチに付いていなければ git checkout --detach origin/main）。"
elif $remote; then
  ctx="作業ブランチが origin/main より ${behind} コミット遅れています。働き方の文書（AGENTS.md、docs/agents/ など）は、git show origin/main:<パス> で main の版を読んでください。main を取り込むかは、作業に合わせて決めてください。"
else
  ctx="作業ブランチが origin/main より ${behind} コミット遅れています。作業を始める前に git merge origin/main で取り込んでください。衝突したら、解いてから始めてください。"
fi

jq -n --arg ctx "$ctx" '{hookSpecificOutput: {hookEventName: "SessionStart", additionalContext: $ctx}}'
