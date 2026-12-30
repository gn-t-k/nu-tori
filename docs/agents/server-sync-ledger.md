# サーバーの同期の帳簿と記録の種類

- 同期の共通の仕組み（帳簿）は `src/domain/sync-ledger/`。冪等、控え、変更の並び、取りに行く変更の 500 件の区切りは帳簿が持つので、種類に書き写さない
- 種類を足すときは、いまある種類と同じく、名前の一覧（`domain/record-types.ts`）と、層ごとに分かれた4つの登録簿に1行ずつ足す（どれも名前の順）。書き込みの `oneOf` の並びは登録簿の順で決まるので、並びが変わるのを受け入れる
- 種類の名前と書き込みの種類の名前（`domain/sync-ledger/write-kind.ts`）は、変更の並びと控えの行に残り続ける。名前を変えず、種類を登録簿から外さない。外すと、その種類を書いたアカウントの 0 から取り直す要求が投げ続ける。書き込みの種類の名前を変えると、控えを数える計算（体重の版など）が古い控えを数えなくなる
- サーバーだけが書く種類は `createServerOnlyKind` で作る。親の記録の ID を記録の ID にし、親と一緒に消える種類（推定の状態など）は、`whenGone` を `deletion_mark` にして親を渡す
- 記録が消えたことの届け方は、種類の `whenGone` の1か所で決める。削除の印を残す種類は `deletion_mark`、削除の印を持たず、ほかの記録から計算する種類（体重の傾向など）は、無くなったことも変更として届ける `absence`、消えない種類は `never`
- 受け口の種類の、書き込みのスキーマ・値のスキーマ・変換は、種類の受け口の入口（`src/<種類>/http/<種類>-http-kind.ts`）の1ファイルに書き、ファイルに分けない
- `openapi.json` の `RecordKindName` は端末が自分の登録簿と突き合わせるためのもので、応答の `kind` を解くのには使わない（`kind` は文字列のまま。知らない種類は端末が読み飛ばす）
- 変更の並びの表（`record_changes`）に書くのは帳簿だけにする。種類と置き場は、変えた記録を帳簿に渡す
  - 書き込みが自分の記録のほかに変える記録（食事を消すときの料理など）は、`decide` が返す `addedChanges` に載せる。`commit` の中で初めて変えた記録が分かるとき（推定の書き込みの口が足す推定の状態の変更）は、`commit` に渡る `addChange` で足す
  - 受け付けない決定は、端末が書き込みと一緒にキャッシュに当てた、書き込みの記録の外の記録（料理の量の直しで比例させた材料）を `redeliveredChanges` に載せる（`docs/agents/sync.md` の「受け付けなかった書き込みに添える今の値」）
  - ほかの種類の記録から計算する種類（体重の傾向、いつもの時刻、いつもの料理）は、`RecordKind` の `follows` で元の種類（いくつでも並べられる）のあとに走らせ、書いたあとの記録を読んで自分の行を書く。元の種類は、計算する種類を知らない（`decide` で、書いたあとの記録をメモリの上で作り直さない）
    - 行を持たず、読むたびに計算する種類（いつもの料理、いつもの食事の時刻、体重の傾向）は、元の種類を `src/domain/computed-record-kinds.ts` の1つの表に書き、`createComputedKind` で作る。端末の書き込みのあと（`afterDeviceWritesTo`）と、書き込みの外で記録が変わったあと（`afterChangesOf`）の両方を、帳簿と下の入口がこの表から読む
    - 計算する種類の計算そのものを変えても、新しい値は端末に届かない。端末は元の記録が次に変わるまで前の値を持ち、サーバーの判定はその場で新しい計算を使う
  - 端末の書き込みの外（受け口の要求、アラーム）で記録を変えるときは、記録の変化を書く入口（`src/domain/record-change-writer.ts` の `RecordChangeWriter`）の `run` の中で行を書き、変えた記録を `addChange` で渡す。流れ（推定・返事・読み分け・写真の受け取り）は帳簿を組まず、入口と、自分が読み書きする置き場だけを受け取る。計算する種類の変更を道ごとの口で足さない（記録を作る道が増えたときに漏れる。上の `afterChangesOf` に書く）
- プラグインの書き込みは、帳簿の `push` に `source: { type: "plugin" }` で渡す（`src/account/domain/account-requests.ts`）。
- サーバーが、端末の書き込みと同じ直しを当てるとき（返事が当てる食事の直し）は、記録の変化を書く入口の `appendSyncWrites` に書き込みを渡す
  - 控えは、送った文章を作った要求の続きの位置に書く。`sync_request_logs` に行を足すと、下の「要求の記録」の使い道（最後の要求の版やタイムゾーン）が、端末から届いていない値になる
  - 1つでも断られたら、渡した書き込みを全部巻き戻して失敗を返す
- 料理の中身を直す書き込み（材料を消すものを含む）は `decideDishEdit`（`src/dish/domain/`）で、料理か食事を消す書き込みは `planDishDeletion`・`planMealDeletion` で決定を作り、`src/reply/http/meal-correction.test.ts` の「直したあとに料理が変わったとき」にテストを足す。使わないと、「元に戻す」が使う人の直しを上書きする。食事の時刻の直しと、推定が当たったときは使わない
- 書き込みを当てたときに PostHog に送る出来事（食事を受け取った、など）は、`decide` が返す `usageEvents` に載せる

## 要求の記録

`sync_request_logs`・`sync_device_request_logs`・`sync_request_time_zones`・`sync_plugin_request_logs`・`sync_push_logs`・`sync_pull_logs` は正本の一部で、アカウントの削除まで残す（プライバシーポリシーの「5. 保存する期間と削除」）。行を消さない。消す決まりを足すときは、先に次の使い道を別の置き場へ移す。

端末の要求は `sync_device_request_logs` に、プラグイン（Claude・ChatGPT）の要求は `sync_plugin_request_logs` に行がある。`sync_request_time_zones` は、タイムゾーンを伝えてきた要求にだけ行がある（プラグインは伝えない）。

- `sync_request_time_zones.time_zone`: 最後に受け取った同期の要求の値が「ユーザーのタイムゾーン」（`src/durable-object/create-latest-time-zone-store.ts`）。同期の外の要求（目標の設定、サインイン）もタイムゾーンを持つが、ここに書かない
- `sync_device_request_logs.app_version`: 最後に受け取った同期の要求の値を「使っているアプリの版」とし、表示できない版の人に食後のフィードバックを作らない（`src/durable-object/create-latest-app-version-store.ts`）
- `sync_request_logs.received_at`:
  - いつもの時刻の学び直しの順（`src/usual-weighing-time/durable-object/create-usual-weighing-time-store.ts`）
  - 送った文を受け取った時刻。読み分けのアラームの時刻に使う（`src/sent-text/durable-object/create-sent-text-store.ts` の `findUnclassified`）
  - 送り直しの返事の依頼の時刻（`src/reply/durable-object/create-reply-store.ts` の `selectRequestTimes`）
  - 食事を受け取った時刻。写真待ちの期限の起点（`src/meal/durable-object/create-meal-photo-store.ts` の `findMealsAwaitingPhotos`）
  - 直近 24 時間の書き込みの数（プラグインの分も数える）と、端末の前の要求の時刻（`src/durable-object/create-ledger-store.ts`）
