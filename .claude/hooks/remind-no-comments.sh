#!/bin/bash
set -euo pipefail

command=$(jq -r '.tool_input.command // empty')

if ! grep -qE '(^|[^[:alnum:]_-])git([[:space:]]+[^;&|[:space:]]+)*[[:space:]]+commit([[:space:]]|$)' <<< "$command"; then
  exit 0
fi

context="コミットの前後に見直す: 足したコードのコメントは pstack の no-comments（Comment Sicko）で消すか名前・型・テストに置き換え、足した文書の行がコードの言い直しなら no-prose で消す。直したら push の前にコミットし直す。"

jq -n --arg context "$context" '{hookSpecificOutput: {hookEventName: "PreToolUse", additionalContext: $context}}'
