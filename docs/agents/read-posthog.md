# PostHog を読む

利用の数（出来事の件数、続き具合、ファネル、変えた前後の差）は、`scripts/posthog-query` で読む。MCP の設定には PostHog を置かない。調べた経緯は `docs/research/posthog-agent-access.md`。

- 率は応答に無いので、件数から自分で割る
- PostHog に送るのは本番だけ（サーバーも、iOS のリリースビルドだけ）なので、環境は名指さない。読んだのは本番の数になる
- 期間は8週ほどに絞り、人の一覧と出来事の行（`EventsQuery`、`SELECT *`）は取らない
- 読んだ中身のうち、`distinct_id`（アカウント ID）、`person_id`、`$session_id`・`$device_id`・`$anon_distinct_id` などの ID、人の属性、1人ごとの行は、公開の Issue・PR・コメントに貼らない。貼るのは集計（件数・率・差・中央値の秒、版・週ごとの内訳）までで、1〜2人の内訳は「数人」とまとめる
- 鍵は読むだけにする。個人の API キーで、スコープは `query:read` だけ（preset「Performing analytics queries」）、届く範囲は nu-tori のプロジェクトだけにする（この鍵で `HogQLQuery` と `RetentionQuery` が通ることを 2026-10-09 に確かめた）。`query:read` でも `persons` の表は読めるので、ID を外に出さないことは上の決まりで守る。Worker が人を消す `POSTHOG_PERSONAL_API_KEY` は使わない
  - `NU_TORI_POSTHOG_PROJECT_ID`（プロジェクトの URL の数字）と `NU_TORI_POSTHOG_READ_KEY` に置く。Claude Code on the web では環境 `nu-tori` と `nu-tori-discovery` に置く
- `429` が返ったら、Query API の回数か読む量の予算（`api_queries_budget_exceeded`）を超えている。PostHog の Query API の文書で上限を読む
