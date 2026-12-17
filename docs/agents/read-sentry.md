# Sentry を読む

Sentry の課題・イベント・スタック・端末・版・件数は、`scripts/sentry`（Sentry の公式の CLI、npm の `sentry`）で読む。MCP の設定には Sentry を置かない。調べた経緯は `docs/research/sentry-agent-access.md`。

- 書き込みのコマンド（`resolve`、`archive`、`merge` など）と、Seer を使うコマンド（`explain`、`plan`）は使わない。直した課題を解決にするのは、`docs/agents/production-alerts.md` のワークフローで、エージェントはその Issue を完了で閉じれば足りる（直した PR の `Closes #<番号>`）
- 読んだイベントの中身（端末の ID、利用者、要求のヘッダー）は、公開の Issue・PR・コメントに貼らない。貼るのはスタックの関数名と、版・OS・件数まで
- 認証は読むだけにする
  - Mac: 開発者が `scripts/sentry auth login --read-only` を一度走らせる
  - クラウドのセッション: 読むだけの個人のトークン（スコープ `org:read`・`project:read`・`team:read`・`event:read`・`member:read`）を `NU_TORI_SENTRY_READ_TOKEN` に置く
  - dSYM を上げる組織のトークン（Xcode Cloud の `SENTRY_AUTH_TOKEN`）は課題を読めないので、使い回さない
