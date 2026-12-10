# server

nu-tori のサーバー。TypeScript で書き、Cloudflare で動かす（ADR-0011・0012）。

## 構成

- D1 と R2 は、`wrangler.jsonc` に書く前に、開発者に場所のヒント（`--location apac`）を付けて手で作ってもらう。デプロイのときの自動作成は場所のヒントを渡せず、CI が作ると CI の近くに置かれる。`wrangler.jsonc` には名前だけを書き、CI は名前で見つける
- Workers で動かないライブラリが要る処理が出たら、その部分だけ別の基盤に置く
- 秘密の値は `wrangler secret` に置き、`wrangler.jsonc` の `secrets.required`（使う環境に。本番だけの値は本番だけ）に名前を書く。GitHub Actions の秘密の値を足すときは `docs/agents/ci.md` を読む
- 推定・読み分け・返事（LLM の提供元、その鍵と費用の上限、Workers AI と AI Gateway、成分表のデータファイル）に触るときは、`docs/agents/server-llm.md` を読む

## 層

- 記録の種類ごとのまとまりは `src/<種類>/` に置き、中を層のサブフォルダ（`domain/`、`durable-object/`、`http/`）に分ける。置くもの: 種類の型、その種類だけにかかる受け付けの決まり、置き場の型と実装、受け口のスキーマと変換、その種類の同期のテスト。記録の種類ではない流れ（推定は `src/estimation/`、返事と読み分けは `src/reply/`）とアカウントの口（`src/account/domain/`）も同じ形にする。経路、認証、観測、`AccountDurableObject`、Durable Object の移行の並び、種類をまたぐ同期の仕組みは、層の置き場（`src/http/`、`src/durable-object/`、`src/domain/` など）に置く
- 機能を第一の軸にする切り方（`src/<機能>/` の下に層を置く）を採らなかった理由は、[コードの置き方を縦に切るか（#153）](https://github.com/gn-t-k/nu-tori/issues/153) にある
- ドメイン層は、実行基盤の型や API に触れない。ドメイン層が要る置き場と外への呼び出し（記録の置き場、写真の控え、LLM の提供元など）は、ドメイン層が型を定め、基盤に固有の層（Durable Object、D1・R2・LLM の提供元・Apple の API への入出力）がそれを実装する。import は `.oxlintrc.json` の `no-restricted-imports` が守るが、import の文字列だけを見るので、別名の import を使い始めたら dependency-cruiser を考える
- 1人の記録を読み書きするドメインの処理は、その人の Durable Object の中で動かす。入口（受け口の Worker からの要求と、アラーム）ごとの処理は、アカウントの口（`src/account/domain/account-requests.ts` の `accountRequests`）に関数を1つずつ置く。関数は、ドメイン層が型を定めたストアと要求と今の時刻（要るときだけ）を受け、結果と、起きた利用状況の出来事（`AccountResponse`）を返し、アラームの時刻は返さない（次の項）。出来事を作るところ（口、流れ、種類）は利用状況の設定を読まない
- Durable Object のクラスは、名前（`ctx.id.name`）からアカウント ID を得て Sentry に付ける、ストアを組んで口を呼ぶ、アラームを張り直す、返った出来事を送る、だけをする薄い層にする。受け口からの要求のあとは、記録を変えたかによらず、`respondRearmingAlarm` がいつも仕事の並びから次の時刻を出し直して張る。要求ごとに張るかを選ばない（選ぶと、時刻を動かす記録を書いた要求で張り忘れる。#778）。例外は、表ごと消す記録の削除（`eraseRecords` が表と一緒にアラームも外す）と、アラーム自身（口が出した時刻に張る）。送るかどうか（利用状況の設定）は、どの入口の出来事も通る送る前の1か所（`selectSendableUsageEvents`）で、口が答えを出し終えた直後の設定で決め、出来事を送る道をほかに作らない。入口を足すときは、口に関数を足してから、Durable Object に同じ形のメソッドを足す
- HTTP の受け口は、記録を読み書きする要求なら、セッションを確かめ、回数の歯止めをかけてから、その人の Durable Object を呼ぶだけにする。まだセッションのないサインインと Apple のサーバー間通知は、受け口の Worker の認証で受ける。アカウントの削除は、受け口の Worker でドメイン層を呼ぶ。Durable Object の中身を消すときも、その Durable Object の入口を呼んで行う
- 要求の本文の大きさの上限は、受け口の入口（`src/http/limit-request-body/`）でかかる。それより大きい本文を受ける経路を足すときは、入口に上限を足す。同期の書き込みの量の上限は `docs/agents/sync.md` の「量の上限」
- 受け口は、アカウント ID を名前にして Durable Object を引き（`getAccountDurableObject`）、メソッドの引数にはアカウント ID を渡さない（#1077。理由は `identifyAccount` のコメント）
- 受け口のスキーマは要求の形だけを確かめる。受け付ける値の範囲はドメイン層で確かめる
- 想定した失敗（`docs/agents/languages/typescript.md` の「失敗の扱い」）を状態コードに直すのは受け口で行う
- 失敗した段（R2、LLM の提供元の呼び出しなど）は、例外の `stage` の欄に持たせる。受け口の要求ごとのログ（`src/http/observe-request.ts`）が、例外の名前と一緒に出す
- 開発用と本番で出たログと、呼び出しの数・誤り・CPU 時間を読むときは、`docs/agents/read-cloudflare.md` を読む

**Why:** ドメイン層を基盤から切り離しておくと、基盤を移るとき（出口は ADR-0012）に書き直すのが基盤に固有の層だけで済む。ただしそれは、移り先が同じプロセスで同期に読み書きできる SQLite のときだけで、ネットワーク越しの DB なら、ドメイン層も書き直す。置き場の口が同期の関数で、今の値を読むたびに数本のクエリで組み立てる読み方も、SQLite が同じプロセスにあることに頼っているため（#1049）。

## API

- 出回っている最も古い版のアプリとも動くようにする。API の変更は足すだけにし、壊す変更は新しい版のエンドポイントとして出す。最低バージョン（本番の `vars` の `MINIMUM_APP_BUILD`）より古いビルドは締め出すので、この「最も古い版」から外れる。締め出すかの線引きと上げる手順は `docs/agents/ios-release.md`
- 締め出し（`src/http/reject-unsupported-app-build/`）は、Apple のサーバー間通知を除く `/v1` の経路のすべてにかかる。アプリから来ない経路を足すときは、入口の外す経路に名前を足す

## 同期の帳簿

- 記録の種類を足す・直すとき、同期の帳簿（`src/domain/sync-ledger/`）に触るとき、端末の書き込みの外（受け口の要求、アラーム）で記録を変えるとき、書き込みで PostHog に送る出来事を足すときは、`docs/agents/server-sync-ledger.md` を読む

## 出し方のページと LP の例

- 成分表のデータか、推定消費カロリー・1日の目安・毎週の見直しの決まりを変えて、`scripts/check server --fix` で例の数字（出し方のページの「Aさんの例」と、LP の版 a の見本）を書き出し直したら、ページの本文（`site/src/pages/daily-guide-page.tsx`・`landing-a-page.tsx`）が新しい数字と合うかを読む

## 認証

- 認証は Better Auth に任せる（ADR-0019）。Better Auth の表は D1 の中の認証の置き場に閉じ、ほかの表と Durable Object はアカウント ID だけを見る
- Better Auth の HTTP の口（`/api/auth/*`）は出さない。受け口の経路から Better Auth の `api` と `$context` を呼ぶ。経路をスキーマつきで OpenAPI の文書に載せ、Apple の識別子を返す口（アカウントの一覧など）を出さないため

## 身体データ

- 身体データと使い始める前の摂取エネルギーは、目標と推定消費カロリーの計算に使ったら捨て、DB にもログにも残さない（ADR-0009）

## 目標の設定と週の見直し

- 目標の設定の要求（`/v1/goal-setup/*`）と、週の見直し・達成・期限の日の確定に触るときは、`docs/agents/server-goals.md` を読む

## DB

- 表を足す・置き場を探すときの、仕様ごとの表の置き場は `docs/agents/table-design.md` の「既存の表の置き場」にある
- サブスクリプションの状態の種類は、Durable Object の外の事実（D1 のテストユーザーの旗と、環境変数 `BILLING_STARTED_ON` の課金を入れた日）も読む。Durable Object は、記録の置き場を組む要求とアラームのたびに読む（旗の変化を Durable Object が知らないため）。状態の変更を帳簿に足すのは、取りに来た要求が変更を返す前の1か所（`src/subscription-status/domain/catch-up-subscription-status-change.ts`）だけにし、事実を書く口（取引の知らせ、通知、最初のサインイン）とアラームは足さない。状態は事実が変わったときしか変わらないので、旗の変化も事実の変化も次に取りに来たときに届く
- DB から読んだ区分の文字列は、宣言の `text({ enum })` から導いた型で受け、読み戻す関数を書かない
- 置き場のテストの行は `@praha/drizzle-factory`（`src/durable-object/testing/durable-object-factory.ts`）で作る。`create()` は Promise を返すので、同期の `transactionSync` の中では使わない
- Durable Object の移行は、各 Durable Object が起動するときに版の小さい順に当てる。並んだ PR の移行は版の大きいほうが先に当たることがあるので、並んで足す移行どうしは互いに頼らない形にする
- D1 と Durable Object のどちらの移行も足すだけにし、1つ前の版のコードでも動く形にする（下の「デプロイ」で、移行を当ててからコードを出すため）
- あとで `meals`・`dishes`・`ingredients` の子の表を足すとき、自分の削除の印を持たない子（文章の食事のサブセット、料理が対象の予定のつなぎ、料理を作った推定など）は `ON DELETE CASCADE` にする。1つ前の版のコードは、あとで足した子を知らずに親を消すので、NO ACTION だと食事を消す書き込みが外部キーの違反で送り直され続ける
- 控えだけを指す修正の行（時刻・名前・量の修正）は、外部キーで記録を指さず、料理・食事を消す口が、その記録を書き換えた控えから探して消す
- 索引は、同期の要求ごとに走る引き方に加え、アラームや推定の開始ごと、記録を受け取るごとに走る引き方にも置く。行が食事の数ほど増え続ける表（予定・推定・試み・料理・材料など）が対象になる。引く道が無いもの（控えから削除の印を引く）や、索引が効かない引き方（待っている予定を、推定も見送りも無いことで出す）には置かない
- Durable Object のアラームは一度に1つしか張れない。アラームで動かすもの（推定など）は、予定を DB に持ち、仕事（`src/domain/alarm-job.ts`）にして1つの並び（`src/domain/account-alarm-jobs.ts`）に足す
  - テストの実行環境でも、張ったアラームはひとりでに動くので、アラームの結果を確かめるテストは `runDurableObjectAlarm` で動かしたうえで `vi.waitFor` で待つ
- 記録に対しては、全員をまたぐ SQL は書けない。全員をまたぐ分析は、記録を書くときに分析用の出来事を PostHog に送って行う

## テスト

- D1 と Durable Object の中身は、テストのあいだ消えない。テストごとに新しい ID（`generateRecordId()`）で書く
- LLM の評価（`evals/`）は手で回し、CI と `scripts/check` には入れない。読み分け（classify）と返事（reply）の両方が対象で、揺れを見るため `--repeat 3` で回す。別の版との比べは `evals:compare` を使う（#565）。PR の本文には、評価したコミットの SHA ごとに要約を貼る。もとの版と `src/` の関数の形が違うと evals:compare は動かない
- 開発用の環境で主な流れを確かめるジョブ（`e2e/`）と、そのためのサインインの口（`/v1/e2e/*`）に触るときは、`docs/agents/server-e2e.md` を読む

## デプロイ

- main へのマージごとに、開発用、本番の順にデプロイする（`deploy.yml`）。どちらも D1 の移行を当ててから Worker を出す。TestFlight の版は main から配られて本番につなぐので、main にある API は本番にも出ているようにする
- 本番の前に、浅い確認（開発用に出した Worker が応答し、D1 を読めるかだけを見る `GET /health`）を挟み、本番のデプロイは開発用のデプロイと浅い確認の両方が通ったときだけ動く。主な流れを通す `main-flow-on-development` は本番を待たせない
- `GET /health` は認証なしで呼べるので、本文に記録の中身もアカウントの情報も入れない（ADR-0017）
- 出したあとに壊れたら、前の版のコードに戻さず、直した新しい版を出す（roll forward）。移行は足すだけでも、既存の列に新しい値（記録の種類 `meal` など）が入るので、前の版のコードがそれを読めず、そのアカウントの取りに行く要求が失敗し続けうる
  - 例外は、依存だけを上げた PR の revert。依存だけの PR は DB に書く値を変えないので、前の版のコードに戻しても読めない値が無い。戻し方は `docs/agents/dependencies.md` の「壊れたときの戻し方」
- CI の API トークンの権限は、Workers の Admin（まだ無い Worker を作るのに要る）、D1 の編集、`nu-tori.app` のゾーンの Workers Routes の編集（独自ドメインを付け替えるのに要る）だけ。レガシーの Workers Scripts は使わない。CI にほかの製品を触らせるときは、開発者にトークンの権限を足してもらう
