# サーバーの同期の帳簿と記録の種類

- 同期の共通の仕組み（帳簿）は `src/domain/sync-ledger/`。冪等、控え、変更の並び、取りに行く変更の 500 件の区切りは帳簿が持つので、種類に書き写さない
- 種類を足すときは、名前の一覧（`domain/record-types.ts`）に名前を足し、種類のまとまりを `src/<種類>/` に作って（見本はいまある種類）、層ごとに分かれた4つの登録簿に1行ずつ足す（どれも名前の順）: `domain/create-record-kinds.ts`、`domain/record-kind-stores.ts`、`durable-object/create-record-kind-stores.ts`、`http/sync-routes/http-record-kinds.ts`。書き込みの `oneOf` の並びは登録簿の順で決まるので、並びが変わるのを受け入れる
- サーバーだけが書く種類は `createServerOnlyKind` で作る。親の記録の ID を記録の ID にし、親と一緒に消える種類（推定の状態など）は、`whenGone` を `deletion_mark` にして親を渡す
- 記録が消えたことの届け方は、種類の `whenGone` の1か所で決める。削除の印を残す種類は `deletion_mark`、削除の印を持たず、ほかの記録から計算する種類（体重の傾向）は、無くなったことも変更として届ける `absence`、消えない種類は `never`
- 受け口の種類の、書き込みのスキーマ・値のスキーマ・変換は、種類の受け口の入口（`src/<種類>/http/<種類>-http-kind.ts`）の1ファイルに書き、ファイルに分けない
- `openapi.json` の `RecordKindName` は端末が自分の登録簿と突き合わせるためのもので、応答の `kind` を解くのには使わない（`kind` は文字列のまま。知らない種類は端末が読み飛ばす）
- 変更の並びの表（`record_changes`）に書くのは帳簿だけにする。種類と置き場は、変えた記録を帳簿に渡す
  - 書き込みが自分の記録のほかに変える記録（食事を消すときの料理など）は、`decide` が返す `addedChanges` に載せる。`commit` の中で初めて変えた記録が分かるとき（推定の書き込みの口が足す推定の状態の変更）は、`commit` に渡る `addChange` で足す
  - 受け付けない決定は、端末が書き込みと一緒にキャッシュに当てた、書き込みの記録の外の記録（料理の量の直しで比例させた材料）を `redeliveredChanges` に載せる（端末がそれらを取りに行く変更で今の値に戻すため。`docs/agents/sync.md` の「受け付けなかった書き込みに添える今の値」）
  - ほかの種類の記録から計算する種類（体重の傾向、いつもの時刻、いつもの料理）は、`RecordKind` の `follows` で元の種類（いくつでも並べられる）のあとに走らせ、書いたあとの記録を読んで自分の行を書く。元の種類は、計算する種類を知らない（`decide` で、書いたあとの記録をメモリの上で作り直さない）。元の記録が端末の書き込みの外（アラームの読み分けと推定）でも変わる種類（いつもの料理）は、記録の変化を書く入口（`src/domain/write-record-changes-to-stores.ts`）が、元の種類（`src/usual-dishes/domain/usual-dishes-input-record-types.ts`）の変更が足された `run` のあとに変更を足す。道ごとの口では足さない（読み分けが食事を作る道で漏れた）
  - 端末の書き込みの外（受け口の要求、アラーム）で記録を変えるときは、記録の変化を書く入口（`src/domain/record-change-writer.ts` の `RecordChangeWriter`）の `run` の中で行を書き、変えた記録を `addChange` で渡す。推定の予定と結果は `estimation`、返事の流れの出来事は `reply` で書く。流れ（推定・返事・読み分け・写真の受け取り）は帳簿を組まず、入口と、自分が読み書きする置き場だけを受け取る
- 書き込みを当てたときに PostHog に送る出来事（食事を受け取った、など）は、`decide` が返す `usageEvents` に載せる。送るかどうか（利用状況の設定）は、Durable Object が送る前の1か所で決める（`server/AGENTS.md` の「層」）
