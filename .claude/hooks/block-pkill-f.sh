#!/bin/bash
set -euo pipefail

command=$(jq -r '.tool_input.command // empty')
command=${command//$'\\\n'/ }

if ! grep -qE '(^|[^[:alnum:]_-])(pkill|pgrep)[[:space:]]([^;&|]*[[:space:]])?(-[[:alpha:]]*f[[:alpha:]]*|--full)([[:space:]]|$)' <<< "$command"; then
  exit 0
fi

reason="pkill -f・pgrep -f はコマンドライン全体に当たるので、そのパターンを含むこの Bash のシェル自身も止めます（exit 144）。代わりに、run_in_background で回したコマンドは終わりの知らせを待つか、止めるなら ps などで PID を確かめて kill <PID> で止めてください。文字列（コミットメッセージなど）に書いただけなら、Write で書いたファイルで渡してください（heredoc もこのコマンドの文字列に入ります）。"

jq -n --arg reason "$reason" '{hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: $reason}}'
