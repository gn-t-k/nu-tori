# Cloudflare を読む

サーバーの例外にならない振る舞い（Workers Logs、呼び出しの数・誤り・CPU 時間）は、`scripts/cloudflare` で読む。例外は Sentry で読む。環境と Worker の対応と呼ぶ先は、このスクリプトの1か所に書く。MCP の設定には Cloudflare を置かない。調べた経緯は `docs/research/cloudflare-agent-access.md`。

- 読む
  - ログ: `scripts/cloudflare logs <development|production> [何分前から] [parameters に足す JSON]`。例 `scripts/cloudflare logs production 60 '{"needle":{"value":"alarm"}}'`。JSON の `view`（既定 `events`、ほかに `calculations`・`invocations`）、`limit`、`filters`、`calculations`、`groupBys` は Workers Observability の問い合わせの形のまま渡す。保持は 7 日
  - 指標: `scripts/cloudflare metrics <development|production> [何時間前から]`。時刻と呼び出しの状態ごとの、要求・誤り・CPU 時間と壁時計の時間（単位はマイクロ秒）
  - LP の訪問: `scripts/cloudflare web-analytics [何日前から]`。読み方と鍵は `docs/agents/read-discovery.md`
  - DMARC: `scripts/cloudflare dmarc [何日前から]`（既定 7）。`nu-tori.app` に届いた DMARC の報告の、日（報告を受け取った日で、メールを送った日の翌日ごろ）・送り元の組織（`sourceOrgName`）・報告した組織（`orgName`）・処置（`disposition`）ごとの、通数と SPF・DKIM・DMARC に通った数。GraphQL の zone の `dmarcReportsSourcesAdaptiveGroups` を読む
  - 評価の写真: `scripts/cloudflare evals list [キーの頭]`（キー・バイト数・更新の時刻の JSON）、`scripts/cloudflare evals get <キー> <書き出すパス>`。書くのは `evals put <キー> <上げるファイル>` と `evals delete <キー>`。R2 のバケット `nu-tori-evals` に、評価のケースの写真と正解の JSON を置く（#519）。アプリの写真のバケットとは分け、写真は開発者が撮った市販品だけにする。キーは英数字と `._-/` だけにし、ケースごとに `nutrition-label/<番号>-<名前>/photo-1.jpg`（2枚目は `photo-2.jpg`）と、隣に `expected.json` を置く。開発者は撮った写真を R2 の画面の Objects → Upload で `inbox/` に上げ、どれがどのケースかをエージェントに伝えるだけにする。エージェントが写真の表示を読んで `expected.json` を書き（kcal が 4×P＋9×F＋4×C とおおよそ合うかで読み違いを確かめる）、ケースのフォルダに置いて `inbox/` から消す
- 指標を読んで、速くなった・悪くなったと判断する前に、pstack の `principle-explain-the-number` を読む
- `logs` と `metrics` は、環境を毎回引数で名指す。本番を読んだら、返事にそう書く。`dmarc` はドメインの報告で、環境の区別が無い
- 読んだ中身のうち、`accountId`、zone の ID、Durable Object の ID、要求 ID、要求の URL の値・ヘッダー・IP・User-Agent は、公開の Issue・PR・コメントに貼らない。貼るのは数・率・所要時間、経路の型、状態コード、例外の名前と `failedStage` まで。DMARC は、送り元のサーバーの IP と受け取った側のアドレスを貼らず、送り元と報告した組織の名前と、SPF・DKIM・DMARC の結果の件数まで
- トークンは読むだけにする。アカウントのトークンで、Workers の役割 `Metadata Read-Only` を `nu-tori-development` と `nu-tori-production` に絞ったものと、`Account Analytics Read` と、範囲を `nu-tori.app` に絞った zone の `Analytics Read` だけを付ける（このトークンでログの問い合わせが通ることを 2026-10-09 に、`dmarc` が通ることを 2026-10-28 に確かめた）。zone の `Analytics Read` が無いと、`dmarc` は `zone.analytics.read` の権限が無いという `authz` の誤りで止まる（#775）。デプロイ用の `CLOUDFLARE_API_TOKEN` は使わない
  - Mac: シェルの設定に `NU_TORI_CLOUDFLARE_ACCOUNT_ID` と `NU_TORI_CLOUDFLARE_READ_TOKEN` を書く
  - Claude Code on the web と Cursor の Cloud Agents: 同じ2つを、Sentry のトークン（`docs/agents/read-sentry.md`）と同じ置き場に置く。Cursor の `NU_TORI_CLOUDFLARE_READ_TOKEN` は Runtime Secret にする
- 評価の写真は、上のトークンでなく、`nu-tori-evals` だけを読み書きできる R2 の Account API token（Permissions は `Object Read & Write`、バケットを `nu-tori-evals` に絞る）の、S3 互換の API の鍵の組で扱う。R2 の文書が、このトークンは REST の API で使えないとしているため。上のトークンに R2 の権限を足すと、アプリの写真のバケットまで読めてしまう。エージェントの鍵は読むだけにする決まりの例外で、ケースを足す手間を開発者から外すために書けるようにした。漏れても届くのは、開発者が撮った市販品の写真と正解の JSON だけ。作り直すときは、R2 の Overview の API Tokens の Manage で作り、鍵の組でアプリの写真のバケット（`nu-tori-production-photos` と `nu-tori-development-photos`）の一覧が 401・403 になることを `curl -s -o /dev/null -w '%{http_code}' --aws-sigv4 aws:amz:auto:s3 --user "<Access Key ID>:<Secret Access Key>" "https://$NU_TORI_CLOUDFLARE_ACCOUNT_ID.r2.cloudflarestorage.com/<バケット>?list-type=2&max-keys=1"` で確かめてから（2xx なら Revoke して作り直し、000・5xx は確かめられていない）、下の2か所に置き直す
  - Mac: シェルの設定に `NU_TORI_CLOUDFLARE_EVALS_ACCESS_KEY_ID` と `NU_TORI_CLOUDFLARE_EVALS_SECRET_ACCESS_KEY` を書く（`NU_TORI_CLOUDFLARE_ACCOUNT_ID` もいる）
  - Claude Code on the web と Cursor の Cloud Agents: 同じ2つを、Sentry のトークン（`docs/agents/read-sentry.md`）と同じ置き場に置く。Cursor の `NU_TORI_CLOUDFLARE_EVALS_SECRET_ACCESS_KEY` は Runtime Secret にする
- AI Gateway のログは読まない（ゲートウェイは置いていない。`docs/agents/server-llm.md` の「鍵と提供元」）。Workers AI を呼び始めてゲートウェイを作るときに、トークンに `AI Gateway Read` を足し、スクリプトにゲートウェイの ID とログを読む口を足す。そのときも、要求と応答の本文（`request_head`・`response_head`、`.../logs/<id>/request`・`/response`）は読まない
- アカウント ID かトークンの無い場所で呼ぶと `Not authenticated` で止まる。そのときは開発者に、上のどちらかの置き場に2つとも置くよう頼む
