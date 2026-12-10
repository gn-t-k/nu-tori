# サーバーの LLM の流れ

推定・読み分け・返事（LLM の提供元を呼ぶアラームの流れ）と、その鍵、推定が読む成分表の働き方。

## 鍵と提供元

- 推定の提供元（Anthropic）の API キーは、秘密の値 `ANTHROPIC_API_KEY` に置く。環境ごとの Anthropic のワークスペース（開発用は `nu-tori-development`、本番は `nu-tori-production`）のキーを、それぞれの環境に置く（テストは提供元を偽物に差し替えるので、テストの値は本物に届かない）
- 読み分け（Claude Haiku 5.5。#423 で決めた）も、推定と同じワークスペースの `ANTHROPIC_API_KEY` で呼ぶ。費用の上限はワークスペースの月の上限で、前払いのクレジットは自動で補充する（額と知らせは `docs/agents/production-incidents.md` の「費用の知らせ」）。上限に届くか補充が失敗してクレジットが尽きるとすべての文章が会話になるので、読み分けの呼び出しの失敗を Sentry に送り、急増で知らせる
- 評価（`server/evals`）も開発用のワークスペース `nu-tori-development` のキーで回し、開発用の Worker と月の上限を分け合う。評価は頻繁には回さないので、ワークスペースは分けない（#711）。評価を回した月に上限に届くと、開発用の推定・読み分け・返事が止まり、推定は `identify_dishes` の `bad_request` で失敗し、deploy のワークフローの `main-flow-on-development` が落ちる。Sentry の `environment: development` に「You have reached your specified workspace API usage limits」が出ていたらこれなので、開発者に Console で開発用のワークスペースの上限を上げてもらう
  - 評価を回す鍵 `NU_TORI_ANTHROPIC_API_KEY` は、Mac とクラウドで置き場が違う（#575）。読み方と、無いときに止まる文言は `server/evals/read-eval-api-key.ts` にある
    - Mac: 開発者がキーチェーンに置く（置くコマンドは、止まったときの文言にある）
    - Claude Code on the web: 環境 `nu-tori` の環境変数に置いてある。プロジェクトの既定の環境を `nu-tori` にしてあるので、プロジェクトのスレッドとその子のサブエージェントは鍵を読める。ほかの環境で立ったセッションは読めないので、評価を回すセッションは `nu-tori` で立てる。止まったときの文言は環境に触れないので、クラウドで止まったら、まず環境を確かめる
  - 評価の写真の置き場（R2 の `nu-tori-evals`）と、その鍵は `docs/agents/read-cloudflare.md`
- Workers AI のつなぎ（`ai` の binding）と、環境ごとの AI Gateway は置いていない（#422 で作ったゲートウェイは、読み分けを Haiku 5.5 にしたので消す。#446）。Workers AI を呼ぶようになったら、両方の環境に `ai` のつなぎを書き、ルートの `AGENTS.md` のとおり環境ごとのゲートウェイを作って通し、そのときゲートウェイの設定（支出の上限、ログ、認証）をここに書く。ゲートウェイを名指さずに呼ぶと、ログがオンの `default` のゲートウェイができる
- 提供元の `metadata.user_id` には、アカウント ID でなくその SHA-256 を入れる。推定・読み分け・返事で同じ

## 推定

- 推定と返事はアラームで進め、失敗したら待ちを広げてやり直し、試みの時間の上限を過ぎたら断念する。次に試みる時刻は `src/domain/compute-next-attempt-at.ts` の式で出す
- 推定の予定と結果は、推定の書き込みの口（`src/estimation/domain/write-estimation-events.ts`）を通して書く。推定の状態の変更は口が書く前とあとを比べて足すので、書く場所では足さない
- 推定の回数（1日の上限）は推定の行から数え、日ごとの回数の行は持たない。食事を消しても推定の行は残るので回数は戻らない。テストは `src/estimation/http/testing/insert-counted-estimations.ts` で回数を満たす
- 提供元（`EstimationProvider`）の差し替えの口は `src/estimation/durable-object/create-estimation-provider/` の1つにし、テストは同じフォルダの mock（`mockCreateEstimationProviderOk`・`mockCreateEstimationProviderError`）で偽物に差し替える。提供元そのものの要求の組み立てと応答の読み取りは、Anthropic の API の手前（SDK の `fetch`）を差し替えて確かめる（`testing/stub-anthropic-api.ts`）。再試行はドメイン層が持つので、SDK の再試行は切る
- 提供元の応答の本文は表・ログ・PostHog に送らない。応答のエラーは `captureException` にそのまま渡し、`cause` やメッセージに本文を足さない（ルートの `AGENTS.md` の決まりを提供元の応答に当てたもの、ADR-0017）。評価の describe-llm-call-failure だけは本文を出してよい。推定・読み分け・返事で同じ
- ① には、材料の量と単位に加えて、食べた分の可食部の g の合計（`edibleGrams`）を答えさせ、1単位あたりの g はドメイン層が量で割って出す。量と1単位あたりを別々に答えさせると、重ねて答えたときに掛け算で桁が跳ねる（#517）。① の指示か答えの形を変えたら、`pnpm exec tsx evals/ingredient-grams/check-ingredient-grams.ts` を回し、材料の g がありうる範囲に収まるかを見る
- 栄養成分表示の値（①）と AI の推定の値（②）の、食べ物にありえない濃さの上限（`isPossibleInFood`）は、基準の読み違いで桁が跳ねた答えを落とすためのもので、正しい記録をはじかない高さに置く。材料の g そのものには上限を置かない（鍋ごとの記録や水 2 L は本物の記録で、ありえないと言える高さが無い）
- LLM の呼び出しの失敗の型は、推定・読み分け・返事で同じ1組（`src/domain/llm-call-*.ts`）にする。Anthropic の SDK の失敗をこの型に写すのは `src/durable-object/anthropic/catch-anthropic-failure.ts` の1か所だけにし、提供元を足すときもここを通す
- 提供元の失敗と、確かめに通らない応答は、試みの結果にする。R2 と成分表の段で止まったら投げ、試みを結果の無いまま残して、途中で止まった試みとして数える
- アラームの中は受け口の要求ごとのログを通らないので、アラームが呼び出しごとに `route: "alarm"` のログを出す
- 試み1回分の中身の分岐は、`run-estimation-attempt.test.ts` が、偽の提供元と偽の写真の置き場を渡して直接確かめる。HTTP から動かす推定のテストは、つなぎ（記録・同期・出来事・ログに出ること）と予定（回数、見送り、やり直し、アラーム）に絞り、試みの中身の分岐を足さない
- HTTP から動かす推定のテストは、`src/estimation/http/testing/use-fake-clock.ts` で Date だけを先の時刻にして、アラームがひとりでに動かないようにし、`runDurableObjectAlarm` で動かす。やり直しは時計を進めてから動かす

## 読み分け

- 読み分けの回数は、日付でなく直近 24 時間の幅で数える（推定と返事の数える日とは別。どのタイムゾーンで送っても、どの 24 時間でも上限を超えないため）。上限は推定と返事の1日の上限より十分多く、ふつうの使い方では届かない決め打ちで、プランで同じ。提供元を呼ぶことは、呼ぶ前に回数に数える（`sent_text_classification_calls`。結果を書けずに読み直した文章も、呼んだ数だけ数える）。テストは `src/sent-text/http/testing/insert-counted-classification-calls.ts` で回数を満たす
- 回数切れとサブスクリプション切れ（回数より先に見る）では、提供元を呼ばずに会話にし、返事の依頼を作って止める（あとに回さない）。PostHog には `sent_text_classification_skipped` を送り、`reply_request_halted` は送らない（返事の上限を調整する数に混ぜないため）
- 読み分けはやり直さない。呼んでいるあいだに止まった文章は読み分けの結果の行が無いまま残り、次のアラームで読み直す
- 読み分けと返事の提供元（`ConversationProvider`）の差し替えの口は `src/reply/durable-object/create-conversation-provider/` の1つにし、テストは同じフォルダの mock（`mockCreateConversationProviderOk`・`mockCreateConversationProviderError` の `failingCall`）で差し替える。読み分けの要求（`create-haiku-classification-request.ts`）と基準の文面（`classification-criteria.ts`）は評価 `server/evals/classify` で確かめたので、変えたら回し直す。失敗はどれも会話になるので、`LlmCallError` の `errorType` で分けるだけにする

## 返事

- 返事の試みは、応える文章の送った順に1つずつ提供元を呼ぶ。先に作った返事をあとの文章の窓に入れるため、並べない
- 返事の流れの出来事は、返事の書き込みの口（`src/reply/domain/write-reply-events.ts`）を通して書く。表で守らない決まりは口が書く前に確かめて投げ、送った文章の状態と返事の変更は口が足す
- 回数切れとサブスクリプション切れで止めた依頼は、翌日に回さず、買っても再開しない。テストは `src/reply/http/testing/insert-counted-reply-requests.ts` で回数を満たす
- 返事の要求（`create-sonnet-reply-request.ts`）の思考は `thinking: { type: "between_tools" }` で切る（Sonnet 5.5 は `disabled` を 400 で断る）。指示の文面（`reply-instructions.ts`）・文脈の文面・要求を変えたら `pnpm run evals:reply` を回し直し、すべて通るまで直す。提供元そのものは SDK の `fetch` を差し替え、流す応答は `testing/reply-with-text-stream.ts` で作って確かめる
- 見守る要求（`GET /v1/sent-texts/{sentTextId}/reply-stream`）がつないでいる要求と、試みが流している途中の文は、Durable Object の実体のメモリ（`src/reply/domain/create-reply-watchers.ts`）にだけ持ち、記録に残さない。返事はアラームが作るので、端末が切れても最後まで作る

## 成分表のデータファイル

- 成分表のデータファイル（`src/domain/food-composition/food-composition-table.json`）は手で書き換えない。成分表の版を上げるときや読み方を直したときに、`server/` で `pnpm exec tsx scripts/build-food-composition-table.ts` を回して、文部科学省の本表の Excel から作り直す
- 栄養の項目を足すときは、`shared/nutrients.json` に1行足し、成分表の列との対応（`src/domain/food-composition/nutrient-source-columns.ts`）を足して、データファイルを作り直す
