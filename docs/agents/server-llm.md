# サーバーの LLM の流れ

推定・読み分け・返事・食後のフィードバック（LLM の提供元を呼ぶアラームの流れ）と、その鍵、推定が読む成分表の働き方。

## 鍵と提供元

- 推定の提供元（Anthropic）の API キーは、秘密の値 `ANTHROPIC_API_KEY` に置く。環境ごとの Anthropic のワークスペース（開発用は `nu-tori-development`、本番は `nu-tori-production`）のキーを、それぞれの環境に置く（テストは提供元を偽物に差し替えるので、テストの値は本物に届かない）
- 読み分け（Claude Haiku 5.5。#423 で決めた）も、推定と同じワークスペースの `ANTHROPIC_API_KEY` で呼ぶ。費用の上限はワークスペースの月の上限で、前払いのクレジットは自動で補充する（額と知らせは `docs/agents/production-incidents.md` の「費用の知らせ」）。上限に届くか補充が失敗してクレジットが尽きるとすべての文章が会話になるので、読み分けの呼び出しの失敗を Sentry に送り、急増で知らせる
- 評価（`server/evals`）は、評価だけのワークスペース `nu-tori-evals` のキーで回し、開発用の Worker と月の上限を分け合わない。2026-12 に、分け合っていた評価が上限を使い切り、開発用の推定・読み分け・返事と deploy のワークフローの `main-flow-on-development` まで止めたため分けた（#711 で分けなかった理由「評価は頻繁には回さない」が崩れた）。評価の上限に届いたら評価だけが止まるので、開発者に Console で `nu-tori-evals` の上限を上げてもらうか、翌月まで待つ
  - 返事の評価の判定役は、返事1件につき1回だけ呼び、守ることのすべての項目をまとめて判定させる（`server/evals/reply/judge-reply-rubric`）。項目ごとに呼ぶと、同じ文脈を項目の数だけ送り直して、1回の評価の費用のほとんどが判定役になる
  - `--repeat N` は、返事の評価ではまず全場面を1回回し、落ちた場面だけを合わせて N 回まで回す。揺れる場面のために全場面を回し直さない
  - 評価を回す鍵 `NU_TORI_ANTHROPIC_API_KEY` は、Mac とクラウドで置き場が違う（#575）。読み方と、無いときに止まる文言は `server/evals/read-eval-api-key.ts` にある
    - Mac: 開発者がキーチェーンに置く（置くコマンドは、止まったときの文言にある）
    - Claude Code on the web: 環境 `nu-tori` の環境変数に置いてある。プロジェクトの既定の環境を `nu-tori` にしてあるので、プロジェクトのスレッドとその子のサブエージェントは鍵を読める。ほかの環境で立ったセッションは読めないので、評価を回すセッションは `nu-tori` で立てる。止まったときの文言は環境に触れないので、クラウドで止まったら、まず環境を確かめる
  - 評価の写真の置き場（R2 の `nu-tori-evals`）と、その鍵は `docs/agents/read-cloudflare.md`
- Workers AI のつなぎ（`ai` の binding）と、環境ごとの AI Gateway は置いていない。Workers AI を呼ぶようになったら、両方の環境に `ai` のつなぎを書き、環境ごとのゲートウェイを作って通し、開発用のゲートウェイに低い支出の上限をかける。そのときゲートウェイの設定（支出の上限、ログ、認証）をここに書く。ゲートウェイを名指さずに呼ぶと、ログがオンの `default` のゲートウェイができる
- 提供元の `metadata.user_id` には、アカウント ID でなくその SHA-256 を入れる。どの流れでも同じ

## 推定

- 推定と返事はアラームで進め、失敗したら待ちを広げてやり直し、試みの回数の上限に届いたら断念する。食事の推定だけは、提供元の 400 でもやり直す（月の支出の上限の 400 と、直らない 400 を見分けられないため）
- 断念した食事の推定は、使う人が `retry_meal_estimation` でやり直せ、1日の回数に数える。手動のやり直しの数は予定の並びから数え、表を持たない
- 推定の予定と結果は、推定の書き込みの口を通して書く。推定の状態の変更は口が書く前とあとを比べて足すので、書く場所では足さない
- 推定の回数（1日の上限）は推定の行から数え、日ごとの回数の行は持たない。食事を消しても推定の行は残るので回数は戻らない。テストは `src/estimation/http/testing/insert-counted-estimations.ts` で回数を満たす
- 提供元そのものの要求の組み立てと応答の読み取りは、Anthropic の API の手前（SDK の `fetch`）を差し替えて確かめる（`testing/stub-anthropic-api.ts`）。再試行はドメイン層が持つので、SDK の再試行は切る
- 提供元の応答の本文は表・ログ・PostHog に送らない。応答のエラーは `captureException` にそのまま渡し、`cause` やメッセージに本文を足さない（ルートの `AGENTS.md` の決まりを提供元の応答に当てたもの、ADR-0017）。評価の describe-llm-call-failure だけは本文を出してよい。どの流れでも同じ
- ① には、材料の量と単位に加えて、食べた分の可食部の g の合計（`edibleGrams`）を答えさせ、1単位あたりの g はドメイン層が量で割って出す。量と1単位あたりを別々に答えさせると、重ねて答えたときに掛け算で桁が跳ねる（#517）。① の指示か答えの形を変えたら、`pnpm exec tsx evals/ingredient-grams/check-ingredient-grams.ts` を回し、材料の g がありうる範囲に収まるかを見る
- ① には、覚えていることを、写真と文章で分からないところの手がかりとして渡す（`personal-notes-section.ts`）。文面を変えたら、`pnpm exec tsx evals/personal-notes/check-notes-in-estimation-and-feedback.ts` を回し、写っている材料が消えず、書いた量が勝つかを見る
- 材料を足す推定（`identify-ingredient.ts`）には、写真も覚えていることも渡さず、使う人の書いた名前と量だけで答えさせる。足す材料は写真に写っていないことが多く、覚えていることの文面は1食の食事に向けて書いてあるため
- 栄養成分表示の値（①）と AI の推定の値（②）の、食べ物にありえない濃さの上限（`isPossibleInFood`）は、基準の読み違いで桁が跳ねた答えを落とすためのもので、正しい記録をはじかない高さに置く。材料の g そのものには上限を置かない（鍋ごとの記録や水 2 L は本物の記録で、ありえないと言える高さが無い）
- LLM の呼び出しの失敗の型は、どの流れでも同じ1組にする。Anthropic の SDK の失敗をこの型に写すのは `src/durable-object/anthropic/catch-anthropic-failure.ts` の1か所だけにし、提供元を足すときもここを通す
- 提供元の失敗と、確かめに通らない応答は、試みの結果にする。R2 と成分表の段で止まったら投げ、試みを結果の無いまま残して、途中で止まった試みとして数える
- 試み1回分の中身の分岐は、`run-estimation-attempt.test.ts` が、偽の提供元と偽の写真の置き場を渡して直接確かめる。HTTP から動かす推定のテストは、つなぎ（記録・同期・出来事・ログに出ること）と予定（回数、見送り、やり直し、アラーム）に絞り、試みの中身の分岐を足さない
- HTTP から動かす推定のテストは、`src/estimation/http/testing/use-fake-clock.ts` で Date だけを先の時刻にして、アラームがひとりでに動かないようにし、`runDurableObjectAlarm` で動かす。やり直しは時計を進めてから動かす

## 読み分け

- 読み分けの回数は、日付でなく直近 24 時間の幅で数える（推定と返事の数える日とは別。どのタイムゾーンで送っても、どの 24 時間でも上限を超えないため）。上限は推定と返事の1日の上限より十分多く、ふつうの使い方では届かない決め打ちで、プランで同じ。提供元を呼ぶことは、呼ぶ前に回数に数える（`sent_text_classification_calls`。結果を書けずに読み直した文章も、呼んだ数だけ数える）。テストは `src/sent-text/http/testing/insert-counted-classification-calls.ts` で回数を満たす
- 回数切れとサブスクリプション切れ（回数より先に見る）では、提供元を呼ばずに会話にし、返事の依頼を作って止める（あとに回さない）。PostHog には `sent_text_classification_skipped` を送り、`reply_request_halted` は送らない（返事の上限を調整する数に混ぜないため）
- 読み分けはやり直さない。呼んでいるあいだに止まった文章は読み分けの結果の行が無いまま残り、次のアラームで読み直す
- 読み分けの要求（`create-haiku-classification-request.ts`）と基準の文面（`classification-criteria.ts`）は評価 `server/evals/classify` で確かめたので、変えたら回し直す。失敗はどれも会話になるので、`LlmCallError` の `errorType` で分けるだけにする

## 返事

- 返事の試みは、応える文章の送った順に1つずつ提供元を呼ぶ。先に作った返事をあとの文章の窓に入れるため、並べない
- 返事の流れの出来事は、返事の書き込みの口を通して書く。表で守らない決まりは口が書く前に確かめて投げ、送った文章の状態と返事の変更は口が足す
- 回数切れとサブスクリプション切れで止めた依頼は、翌日に回さず、買っても再開しない。テストは `src/reply/http/testing/insert-counted-reply-requests.ts` で回数を満たす
- 目安との差、次の食事、このあとの食事に使える量は、Claude に計算や判断をさせず、`src/day-situation/domain/` の判断を言葉にさせる。食後のひとことと同じ判断を読むので、2つが食い違わない。文脈の言い方（`render-reply-context.ts`）は返事にそのまま出やすいので、話し言葉で書く。「C 16 g 超えた」と渡すと、そのまま書いた（2026-12-29）
- 返事の指示の文面（`reply-instructions.ts`）・文脈の文面・要求（`create-sonnet-reply-request.ts`）を変えたら `pnpm run evals:reply` を回し直し、すべて通るまで直す。提供元そのものは SDK の `fetch` を差し替え、流す応答は `testing/reply-with-text-stream.ts` で作って確かめる
- 前の食事のように文脈に無い記録は、Claude がツール（`reply-tools.ts`）で読む。ツールは読むだけにし、数えることと足すことはサーバーがして、書き込みと「今日の状況」の判断はツールにしない。調べるのは3回までで、4回目の呼び出しではツールを使わせない（#1438）
- 返事の思考は切らない。`between_tools` にすると、ツールを呼ばずに本文が空の返事を返した（同じ場面を4回ずつ試して、場面により2〜4回。2026-12-29）
- 文脈の「送った日時」には年を付ける。年が無いと、前の年の記録を探すことがあった（2026-12-29）
- 評価の「前の食事」の場面は、期待する期間と名前で探したときにだけ決まった記録を返す（`server/evals/reply/past-meals.ts`）。探す仕組みそのものは `src/meal/durable-object/search-meals.test.ts` で確かめる
- 直したことを見せられる版かどうかは、指示の文面ごと分ける。1つの文面に「節が無ければ直さない」と書くと、出ていないボタンを案内する返事が残った（#1396）
- 直す対象は、番号だけでなく名前も答えさせる。番号だけだと、本文では正しい料理を挙げながら、別の料理の番号を答えることがあった（#1396）
- 量の直しは、数と一緒に単位も答えさせ、記録の単位への換算はドメイン層がする。数だけを答えさせると、記録が「1 膳」のご飯に「150g」と伝えられたとき、「150 g に直しました」と返事しながら 150 膳にした（2026-12-29、8回中8回）。g の記録に「1膳」のときは、目安の g に置き換えて、そのことを返事に書かせる。「直さずに尋ねる」と指示すると、直していないのに「1膳に直しました」と書くことがあった
- 見守る要求（`GET /v1/sent-texts/{sentTextId}/reply-stream`）がつないでいる要求と、試みが流している途中の文は、Durable Object の実体のメモリ（`src/reply/domain/create-reply-watchers.ts`）にだけ持ち、記録に残さない。返事はアラームが作るので、端末が切れても最後まで作る

## 食後のフィードバック

- 何をどう言うかは Claude に考えさせ、アプリは材料を数えて渡す（`src/day-situation/domain/` と `src/meal-feedback/domain/decide-meal-feedback/`）。先に伝えることと言い方をアプリが決めると、目安を大きく超えた日が続いても、毎回「1日だけなら戻せば足りる」と書いた（2026-12-29）
- 材料の見出しの言葉は、文にそのまま出る。「1割より多く超えた日」と書くと、3割超えた日も「1割以上超えた」と書いた（2026-12-29）
- 文は Claude Haiku 5.5 に書かせる。同じ材料で Sonnet 5.6 に書かせると、文は少し自然になるが、1食の費用が約0.1円から約1.3円になる（2026-12-29）
- 材料の書き方（`format-feedback-request.ts`）か指示の文面（`feedback-instructions.ts`）を変えたら、`pnpm exec tsx evals/personal-notes/check-notes-in-estimation-and-feedback.ts フィードバック` を回し、どの場面も通るかを見て、文を読み比べる

## 覚えていることの読み取り

- 読み取りの成否・回数や、聞いたこと・断ったことが分かる値を、PostHog に送らない（ADR-0025）
- 要求（`create-haiku-personal-note-changes-request.ts`）か答えの形を変えたら、`pnpm exec tsx evals/personal-notes/check-personal-notes.ts` を回し、想定と違う答えを見る

## 成分表のデータファイル

- 成分表のデータファイル（`src/domain/food-composition/food-composition-table.json`）は手で書き換えない。成分表の版を上げるときや読み方を直したときに、`server/` で `pnpm exec tsx scripts/build-food-composition-table.ts` を回して、文部科学省の本表の Excel から作り直す
- 栄養の項目を足すときは、`shared/nutrients.json` に1行足し、成分表の列との対応（`src/domain/food-composition/nutrient-source-columns.ts`）を足して、データファイルを作り直す
