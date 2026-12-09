# 本番の知らせを Issue にする

`.github/workflows/production-alerts.yml` が毎時 17 分に `scripts/production-alerts sentry` を回し、本番（`environment:production`）の Sentry の、新しい・急に増えた・再発した課題を、`needs-triage` と `bug` の Issue にしてロックする。エージェントは `/triage` で拾い、中身は `scripts/sentry` で読む。調べた経緯は `docs/research/alerts-to-issues.md`。

- 公開のリポジトリに書くので、Sentry から取る欄を足すときも、例外のメッセージ（Sentry の課題の題）と利用者を指す値は取らない
- Issue が完了（completed）で閉じたら、ワークフローが Sentry の課題を解決にする。解決の種類は、`nu-tori-ios` は次の版で解決（直した版が App Store に届くまで古い版で起き続けるため）、`nu-tori-server` はすぐ解決（デプロイで全員が新しい版になり、イベントに版を付けていないため）
- スクリプトとワークフローを直すときは、pstack の `principle-make-operations-idempotent` を読む。Issue の本文の印（`sentry-issue`・`sentry-state`）は、途中で止まった回や回し直しがあっても、同じ課題を同じ Issue に収めるための仕組み
- 秘密の値は Sentry の読むだけのトークン `NU_TORI_SENTRY_READ_TOKEN` と、課題を解決にするトークン `NU_TORI_SENTRY_RESOLVE_TOKEN` で、main からだけ使える Environment `production-alerts` に置く。Issue は `GITHUB_TOKEN` で書く
  - 解決のトークンは、個人のトークンでスコープ `event:read`・`event:write`・`org:read`・`project:read`。スクリプトは解決する呼び出しにだけ渡し、読む呼び出しは読むだけのトークンで呼ぶ。エージェントの環境と Mac には置かない（エージェントが Sentry に書かないため）
- Mac で確かめるときは `--dry-run` を付ける（GitHub と Sentry に書かない）
- 公開のリポジトリでは、60 日動きが無いと定期実行が止まる。止まったら Actions の画面で入れ直す
