# 本番の知らせを Issue にする

本番の Sentry の新しい・急に増えた・再発した課題は、`.github/workflows/production-alerts.yml` が Issue にする。中身は `scripts/sentry` で読む。調べた経緯は `docs/research/alerts-to-issues.md`。

- 新しい・急増・再発は、環境でなく課題ごとに決まる。開発用で先に出た失敗が本番で起きても知らせが出るよう、サーバーはまとめ方（fingerprint）に環境を足して送る
- 公開のリポジトリに書くので、Sentry から取る欄を足すときも、例外のメッセージ（Sentry の課題の題）と利用者を指す値は取らない
- Issue が完了（completed）で閉じたら、ワークフローが Sentry の課題を解決にする。解決の種類は、`nu-tori-ios` は次の版で解決（直した版が App Store に届くまで古い版で起き続けるため）、`nu-tori-server` はすぐ解決（デプロイで全員が新しい版になり、イベントに版を付けていないため）
- スクリプトとワークフローを直すときは、pstack の `principle-make-operations-idempotent` を読む。Issue の本文の印（`sentry-issue`・`sentry-state`）は、途中で止まった回や回し直しがあっても、同じ課題を同じ Issue に収めるための仕組み
- 課題を解決にするトークン `NU_TORI_SENTRY_RESOLVE_TOKEN` は、個人のトークンでスコープ `event:read`・`event:write`・`org:read`・`project:read`。main からだけ使える Environment `production-alerts` にだけ置き、エージェントの環境と Mac には置かない（エージェントが Sentry に書かないため）
- 公開のリポジトリでは、60 日動きが無いと定期実行が止まる。止まったら Actions の画面で入れ直す
