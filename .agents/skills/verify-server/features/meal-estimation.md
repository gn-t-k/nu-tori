# 食事の記録と推定

ユーザーが食事を撮る、撮っておいた写真を選ぶ、文章で書いて送ると、サーバーで推定が進み、料理と材料が届く。推定の状態は、写真を待っている、推定中を経て、推定できた・推定できなかったなどになる。無料体験の終わったアカウントでは、推定を始めずサブスクリプションを待っているになる。食べた時刻、料理の名前と量、材料の量を直せる。料理の栄養を数字で入れる、材料を足す・消す、料理を足す・消す、食事を消すこともできる。

## Sub-features

- `meal-captured` 撮った写真の食事を送ると、写真を待っている → 推定中 → 推定できた、と進む
- `meal-captioned` 写真に添えた文（`create_meal` の `sentText`）が、食事と読み分け済みの送った文章として食事につながり、推定に効く
- `meal-captioned-split` 一度に送った写真が分かれた食事のどれにも同じ文を添えると、1つの送った文章に全部の食事がつながり、それぞれの推定に効く
- `meal-picked` 撮っておいた写真の食事も同じく進む
- `meal-written` 文章の食事（食事と読み分けた送った文章）が推定まで進む
- `meal-shop-published` 文章か、写真に添えた文に店の名前が書かれた料理が、外食サーバーの公表値で記録される。品の名前を略していても、店の品の1つに決まれば公表値になる。引けなければ推定になる
- `meal-awaiting-subscription` 無料体験の終わったアカウントの食事が、サブスクリプションを待っているになる
- `meal-estimation-retry` 推定に失敗すると自動でやり直し、それでもできなかった食事を、写真を送り直さずに手動でやり直せる
- `meal-estimation-daily-limit` 1日の推定の回数の上限を超えた食事と料理は、翌日に推定される
- `meal-photo-backup` 写真の控えを送り、ほかの端末から取りに行ける
- `meal-rename-dish` 推定でできた料理の名前を直すと、その名前で推定し直される
- `meal-correct-time` 食べた時刻を直す
- `meal-correct-quantity` 料理の量と材料の量を直す。推定し直さない
- `dish-enter-nutrients` 料理の材料を、数字を入れた材料1つに入れ替える。推定しない
- `dish-add-ingredient-entered` 数字を入れた材料を足す。推定しない
- `dish-add-ingredient-estimated` 名前と量から材料を1つ推定して足す。ほかの材料は変わらない
- `dish-add-ingredient-failed` 足す材料を推定できないと、ほかの材料を変えずに、推定できなかった名前が届く
- `dish-delete-ingredient` 材料を消す。最後の1つは消せない
- `meal-add-dish` 料理を足すと、その料理が推定される
- `meal-delete-dish` 料理を消す
- `meal-nutrition-label` 栄養成分表示が写った食事が、表示の値で記録される
- `meal-nutrition-label-rename` 材料がすべて栄養成分表示の料理の名前を直すと、推定し直さず、表示の材料がそのまま残る
- `meal-delete` 食事を消す

## How to get to it (user POV)

- アプリで食事を撮る。端末は `create_meal`（`entryMethod` `captured`）を送り、続けて `PUT /v1/meal-photos/{photoId}` で写真の控えを送る
- 入力欄の「食事を追加」のメニューの「写真を選ぶ」から、撮っておいた写真を選んで送る。`entryMethod` が `picked` の `create_meal` と写真の控え
- 入力欄に写真が載っているあいだに文を書いて送る。端末は、写真が分かれた食事ごとの `create_meal` に、同じ `sentText` を添えて送る
- 入力欄に食事を書いて送る。端末は `create_sent_text` を送り、読み分けで食事になると文章の食事ができる（送った文章は [送った文章と返事](./reply.md)）
- 食事の画面で時刻を直す（`update_meal`）、「料理を足す」（`create_dish`）、料理を消す（`delete_dish`）。料理の画面で名前を直す（`update_dish`）、量を直す（`update_dish` に `quantity` を添える）、材料の量を直す（`update_ingredient`）
- 料理の画面で「栄養を数字で入れる」（今の材料ぜんぶを `replacedIngredientIds` に載せた `enter_ingredient`）、「材料を足す」（栄養を自分で入れるなら `replacedIngredientIds` が空の `enter_ingredient`、入れないなら `estimate_dish_ingredient`）、材料の行を左へ送って消す（`delete_ingredient`）
- 推定できなかった食事で「推定をやり直す」を押す（`retry_meal_estimation`）
- 写真を持たない端末で食事を見る。端末は `GET /v1/meal-photos/{photoId}` を呼ぶ
- 食事を消す（`delete_meal`）
- 市販品と栄養成分表示を撮る（1枚に並べる、または同じ食事の別の写真）。送るものは撮った食事と同じ

## Driving it with verify-server

Preconditions:

- `$D sign-in "$run" meal` で作ったアカウント
- 推定できた、まで見るなら、`VERIFY_SERVER_ANTHROPIC_API_KEY` に開発用のワークスペースの鍵を渡して立てた回

- **撮った食事を送る。** `m=$($D uuid); p=$($D uuid); now=$(date +%s)000` として、`$D push "$run" meal "[{\"type\":\"create_meal\",\"meal\":{\"id\":\"$m\",\"eatenAt\":$((now-60000)),\"eatenAtUtcOffsetSeconds\":32400,\"sentAt\":$now,\"sentTimeZone\":\"Asia/Tokyo\",\"entryMethod\":\"captured\",\"photos\":[{\"id\":\"$p\"}]}}]"` を送る。`applied` で、取りに行くと `$m` の `meal_estimation_status` が `awaiting_photos`
- **写真の控えを送る。** `$D call "$run" meal PUT /v1/meal-photos/$p --body-file server/e2e/photos/oyakodon.jpg --content-type image/jpeg` を送る。状態コード `204`
- **写真の控えを取りに行く。** `$D call "$run" meal GET /v1/meal-photos/$p --out "$run/evidence/photo.jpg"` を送る。状態コード `200` で、`file "$run/evidence/photo.jpg"` が JPEG（端末が送った縮小版のまま）
- **JPEG でない中身を断る。** `printf 'JPEG ではない' > "$run/evidence/not-jpeg.bin"` として、`$D call "$run" meal PUT /v1/meal-photos/$($D uuid) --body-file "$run/evidence/not-jpeg.bin" --content-type image/jpeg` を送る。状態コード `415`
- **食事より先に届く写真の数の上限。** `$D sign-in "$run" photos` のアカウントで、`for i in $(seq 100); do $D call "$run" photos PUT /v1/meal-photos/$($D uuid) --body-file server/e2e/photos/oyakodon.jpg --content-type image/jpeg; done` を送る。どれも `204`。続けて同じ要求をもう1回送ると `429`。そのあと `create_meal` を先に送った写真の控えを送ると `204`
- **推定が進む。** 写真の控えが届くと `estimating` になる。5 秒おきに `$D pull "$run" meal | jq -c --arg m "$m" '[.[] | select(.kind=="meal_estimation_status" and .record.mealId==$m) | .record.status] | last'` を読む。`estimating` を経て `estimated` になり、`dish` と `ingredient` の記録が `$m` に届く。鍵の無い回では、はじめの試みが失敗すると `retry` が `retrying` の `estimating` になり、1分ほどで `retry` が `available` の `failed` になる
- **推定の失敗の理由を読む。** `$D call "$run" meal GET /v1/e2e/meals/$m/last-estimation-attempt --e2e` を送る。鍵の無い回では `{"lastEndedAttempt":{"result":"provider_error","errorType":"authentication_error"}}`（Anthropic まで届いた）
- **推定をやり直す。** 鍵の無い回で、`$m` が `failed`（`retry` が `available`）になってから、`$D push "$run" meal "[{\"type\":\"retry_meal_estimation\",\"mealId\":\"$m\"}]"` を送る。`applied` で、取りに行くと `$m` の最後の `meal_estimation_status` が `retry` `retrying` の `estimating`。続けてもう1回送っても `applied` で、状態は変わらない。`failed` に戻るのを待って送ることを合わせて3回くり返すと、3回目の `failed` に `retryableAt`（はじめのやり直しから10分後）が付く。その時刻の前に4回目を送ると、`rejected`（`retried_too_often`）で、同じ `meal_estimation_status` が届き直す。料理を足した（`create_dish`）あとは `retry` の無い `failed` になり、送っても推定は始まらない
- **お店の公表値。** 開発用の設定（`USES_EATING_OUT` が `true`）で、手元の外食サーバーを `eating-out-server/` の `pnpm exec cf dev -- --port 8890` で一緒に立てると、`wrangler dev` のログのつなぎ `EATING_OUT` が `[connected]` になる。見本の店と品を手元の `CatalogDurableObject` の SQLite（`eating-out-server/.cloudflare/state/`）に入れ、「見本屋の見本丼 並盛」のように店と品を書いた文章を送る。推定できると、`dish` の名前が「見本丼 並盛（見本屋）」、単位が「食」で、`ingredient` が1つになり、`publishedBy` に店・品・表の URL が付く。`wrangler.log` の `route` `eating_out_search` の `result` が `found`
  - 見本の店に「特製見本丼」だけを入れて「見本屋の見本丼」を送ると、`eating_out_search` の `result` が `not_found` のあと `found` になり、`dish` の名前が「特製見本丼（見本屋）」になる
  - 写真の食事に「見本屋で」と文を添えて送っても、写った料理が見本の品の1つに決まれば、`publishedBy` が付く
  - 外食サーバーを止めてから同じ文章を送ると、`result` が `threw`（止まって答えないなら `timed_out`）になり、`publishedBy` の無い材料で `estimated` になる
- **撮っておいた写真。** `entryMethod` を `picked` にして、食事と写真の控えを送る。同じく `estimating` に進む
- **1つの文を、分かれた食事のどれにも添える。** `t=$($D uuid); now=$(date +%s)000; captioned() { echo "{\"type\":\"create_meal\",\"meal\":{\"id\":\"$1\",\"eatenAt\":$3,\"eatenAtUtcOffsetSeconds\":32400,\"sentAt\":$now,\"sentTimeZone\":\"Asia/Tokyo\",\"entryMethod\":\"picked\",\"photos\":[{\"id\":\"$2\"}]},\"sentText\":{\"id\":\"$t\",\"body\":\"$4\"}}"; }` として、`a=$($D uuid); b=$($D uuid); body=朝はご飯を半分残した。昼はゆで卵を1個のせた; $D push "$run" meal "[$(captioned $a $($D uuid) $((now-14400000)) $body),$(captioned $b $($D uuid) $((now-60000)) $body)]"` を送る。どちらも `applied` で、取りに行くと `$t` の `sent_text` が1つと、`classification` が `meal` の `sent_text_status` が届き、`$a` と `$b` の `meal` の `sentTextId` がどちらも `$t`
  - 続けて `$D push "$run" meal "[$(captioned $($D uuid) $($D uuid) $now 味噌汁は飲んだ)]"` を送ると、`rejected`（`sent_text_already_used`）。`$D push "$run" meal "[{\"type\":\"resend_sent_text_as_conversation\",\"sentTextId\":\"$t\"}]"` は `rejected`（`not_classified_as_meal`）で、食事は消えない
- **上限より長い名前に直す。** 推定できた料理の ID を `d`、`long=$(printf 'あ%.0s' $(seq 101))` として、`$D push "$run" meal "[{\"type\":\"update_dish\",\"dishId\":\"$d\",\"name\":\"$long\"}]"` を送る。`rejected` で理由が `out_of_range`、取りに行っても `$d` の名前は変わらない
- **料理の名前を直す。** `$D push "$run" meal "[{\"type\":\"update_dish\",\"dishId\":\"$d\",\"name\":\"親子丼（大盛り）\"}]"` を送る。`applied` で、取りに行くと `$d` の最後の `dish` の名前が変わっている。続けて `$d` の `dish_estimation_status` が `estimating` を経て `estimated` になり、前の材料が `ingredient_deletion` になって、新しい ID の材料が届く
- **食べた時刻を直す。** `t=$(( $(date +%s) - 3600 ))000` として、`$D push "$run" meal "[{\"type\":\"update_meal\",\"mealId\":\"$m\",\"eatenAt\":$t}]"` を送る。`applied` で、取りに行くと `$m` の最後の `meal` の `eatenAt` が `$t`
- **料理の量を直す。** 名前を直していない推定できた料理の ID を `q` とし、`ings=$($D pull "$run" meal | jq -c --arg q "$q" '[.[] | select(.kind=="ingredient" and .record.dishId==$q) | .record | {ingredientId:.id, quantity:(.quantity*2)}]')` で材料の量を倍にした組を作る。`$D push "$run" meal "[{\"type\":\"update_dish\",\"dishId\":\"$q\",\"name\":\"<今の名前>\",\"quantity\":{\"value\":2,\"proportionedIngredients\":$ings}}]"` を送る。`applied` で、取りに行くと `$q` の最後の `dish` の `quantity` が `2`、`quantitySource` が `corrected` で、`$q` の `dish_estimation_status` は届かない
- **材料の量を直す。** `$q` の材料のうち、今の量が 200 でないものの ID を `i` として（同じ量を送ると `applied` のまま何も変わらない）、`$D push "$run" meal "[{\"type\":\"update_ingredient\",\"ingredientId\":\"$i\",\"quantity\":200}]"` を送る。`applied` で、取りに行くと `$i` の最後の `ingredient` の `quantity` が `200`、`quantitySource` が `corrected`
- **材料を足す（推定）。** 推定できた料理の ID を `q` として、`$D push "$run" meal "[{\"type\":\"estimate_dish_ingredient\",\"dishId\":\"$q\",\"name\":\"ゆで卵\",\"amount\":\"1個\"}]"` を送る。`applied` で、`$q` の `dish_estimation_status` が `ingredientAddition` `{"name":"ゆで卵","failed":false}` を添えた `estimating` を経て、`ingredientAddition` の無い `estimated` になる。`$q` の材料が1つ増え、`addedByUser` が `true`、`quantitySource` が `corrected` で、ほかの材料の ID は変わらない
- **食べ物でない材料を足す。** 上の `name` を `aaaa` にして送る。`dish_estimation_status` が、`ingredientAddition` `{"name":"aaaa","failed":true}` を添えた `estimated` になり、材料は増えない
- **材料を足す（数字）。** `e=$($D uuid)` として、`$D push "$run" meal "[{\"type\":\"enter_ingredient\",\"ingredientId\":\"$e\",\"dishId\":\"$q\",\"name\":\"ドレッシング\",\"quantity\":15,\"unit\":\"g\",\"nutrients\":{\"energy_kcal\":60},\"positionInDish\":10,\"replacedIngredientIds\":[]}]"` を送る。`applied` で、推定を待たずに `$e` の `ingredient` が `addedByUser` と `nutrientsEntered` が `true` で届き、`$q` の最後の `dish` の `version` が前より大きい
- **栄養を数字で入れる。** `$q` の今の材料の ID をすべて並べた JSON の配列を `ids`、`w=$($D uuid)` として、`$D push "$run" meal "[{\"type\":\"enter_ingredient\",\"ingredientId\":\"$w\",\"dishId\":\"$q\",\"name\":\"親子丼\",\"quantity\":1,\"unit\":\"杯\",\"nutrients\":{\"energy_kcal\":720},\"positionInDish\":0,\"replacedIngredientIds\":$ids}]"` を送る。`applied` で、`ids` の材料が `ingredient_deletion` になり、`$q` の材料が `$w` だけになる
- **材料を消す。** 材料が2つ以上の料理の材料の ID を `i` として、`$D push "$run" meal "[{\"type\":\"delete_ingredient\",\"ingredientId\":\"$i\"}]"` を送る。`applied` で、`$i` が `ingredient_deletion` になる。材料が1つだけの料理の材料なら `rejected` で理由が `last_ingredient`
- **料理を足す。** `n=$($D uuid)` として、`$D push "$run" meal "[{\"type\":\"create_dish\",\"dishId\":\"$n\",\"mealId\":\"$m\",\"name\":\"味噌汁\",\"positionInMeal\":10}]"` を送る。`applied` で、`$n` の `dish_estimation_status` が `estimating` を経て `estimated` になり、`$n` の `dish` に `quantity` と `unit` が付き、`dishId` が `$n` の `ingredient` が届く
- **料理を消す。** `$D push "$run" meal "[{\"type\":\"delete_dish\",\"dishId\":\"$n\"}]"` を送る。`applied` で、取りに行くと `$n` の変更が `dish_deletion` と `dish_estimation_status_deletion` になり、その材料の変更が `ingredient_deletion` になる
- **栄養成分表示の写った食事。** 評価のケース（`server/.scratch/nutrition-label/<ケース>/`。無ければ `scripts/cloudflare evals get` で落とす。リポジトリには入れない）のうち、`expected.json` の `target.type` が `meal` で `expected.type` が `labeled` のものを選ぶ。フォルダの `photo-*.jpg` をすべて `create_meal` の `photos` に並べ、それぞれ写真の控えを送る。推定できたら `$D pull "$run" meal | jq -c --arg m "$m" '[.[] | select(.kind=="dish" and .record.mealId==$m) | .record.id] as $ds | [.[] | select(.kind=="ingredient" and (.record.dishId | IN($ds[]))) | .record | {name, quantity, edibleGramsPerUnit, nutrientSource, nutrients}]'` を読む。表示の材料の `nutrientSource.type` が `nutrition_label` で、その材料の栄養を `docs/agents/shared-rules.md` の「栄養の合計」の数え方で出した値と `expected.json` の値の差が、kcal・P・F・C で 1、食塩相当量で 0.1 以内（評価の `judge-nutrition-label-run.ts` の `allowedDifferences` と同じ）で、料理の名前に `nameIncludes` のどれかが入っている
- **表示の料理の名前を直す。** 上の栄養成分表示の写った食事のうち、材料が表示の材料1つだけになった料理を `d` とし、`$D push "$run" meal "[{\"type\":\"update_dish\",\"dishId\":\"$d\",\"name\":\"〇〇の商品\"}]"` を送る。`applied` で、取りに行くと `$d` の最後の `dish` の名前が変わり、`$d` の `dish_estimation_status` は届かず、材料は名前を直す前と同じ ID で `nutrientSource.type` が `nutrition_label` のまま
- **サブスクリプションを待っている。** `$D sign-in "$run" expired --as-of "$(date -u -d '-60 days' +%FT%TZ)"` のアカウントで撮った食事を送る。写真の控えを送ったあと、`meal_estimation_status` が `awaiting_subscription`（鍵が無くても確かめられる）
- **消す。** `$D push "$run" meal "[{\"type\":\"delete_meal\",\"mealId\":\"$m\"}]"` を送る。`applied` で、取りに行くと `$m` の変更が `meal_deletion` と `meal_estimation_status_deletion`（どちらも `record` は空）になる。推定できた食事なら、その料理の `dish_deletion` と材料の `ingredient_deletion` も届く

## Gotchas

- 鍵の無い回の食事の推定は、`authentication_error` の失敗を繰り返して1分ほどで `failed` になる。料理の推定（料理を足す・名前を直す・材料を足す）は、約16分は `estimating` のまま止まって見え、そのあと `failed` になる。どちらも壊れたと読まない
- 写真の控えは、食事より先に届いてもよく、消した食事の写真にも `204` を返す。`204` だけで写真が食事についたと読まず、推定の状態が `estimating` に進むかを見る
- 24時間に受け取る写真の数の上限は、届くまでの要求が回数の歯止めで数分かかるので通さない。食事が届かないまま期限を過ぎた写真の控えの取り消しと、写真が届かないまま期限を過ぎた食事が `failed` になるところは、手元では時刻を動かせないので通せない
- `429` は、アカウントごとの回数の歯止め（1分に 120 回）でも返る。「食事より先に届く写真の数の上限」の項目は、新しいアカウントで1回だけ通し、やり直すときは別の名前でサインインし直す。101 回目より前に `429` が出たら、回数の歯止めと読む
- 推定は Durable Object のアラームで進むので、送った直後の取りに行く要求にはまだ出ない。固定の時間でなく、状態が変わるまで読む
- 1つのアカウントで何度も推定させると、1日の上限に届いて状態が `deferred_to_next_day` になる（料理の推定と手動のやり直しも数える）。壊れたと読まず、新しいアカウントで通す。上限と翌日の推定は手元で通さず、`server/src/estimation/http/estimation-daily-limit.test.ts` が確かめている
- 栄養成分表示の項目は、本物のモデルの読み取りに頼るので、1回の外れで壊れたと読まない。読み取りの揺れは `server/evals/nutrition-label/` の評価で見る
- 推定できた料理を使う入口（料理の名前〈上限より長い名前を含む〉・量・材料の量を直す、栄養を数字で入れる、材料を足す・消す、料理を足す・消す、表示の料理の名前を直す）は、結果まで見るならどれも鍵が要る。鍵の無い回で通せるのは、食事が `failed` になったあとに推定をやり直すところと、料理を足し（`estimating` まで）、消すところだけ
- 「上限より長い名前に直す」は「料理の名前を直す」より先に送る。名前を直して推定し直しを始めた料理（材料が、栄養成分表示・栄養を数字で入れたもの・自分で足したものだけの料理は始めない）は、推定し直しが終わるまで `awaiting_estimation` で断られ、`out_of_range` まで届かない
