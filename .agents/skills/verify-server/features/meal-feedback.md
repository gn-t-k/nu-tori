# 食後のフィードバック

ユーザーが食事を記録し、推定が終わると、その食事の下に AI の短いひとことが届く。覚えていることに知りたいことがあれば、話はそれに合う。最初のひとことには、知りたいことを聞く印が付く。アカウントの画面の「食後のフィードバック」をオフにすると、そのあとの食事には届かない。

## Sub-features

- `feedback-first` 推定が終わった食事に、設定を聞く印の付いたひとことが届く
- `feedback-next` 次の食事のひとことには、設定を聞く印が付かない
- `meal-feedback-every-meal` 設定がオンなら、100 kcal 未満の食事にもひとことが届く
- `meal-feedback-flow` カロリーが目安の10%を超えて多い日だけを「超えた日」と数え、目安を大きく超えた夜に、超えた大きさどおりに言い、続いていれば続いていると言う
- `meal-feedback-allowance` このあとの残りがふだんの量よりはっきり少なければ、朝でも軽めをすすめる
- `meal-feedback-interest` 最初のひとことの下で選ぶか書くと、覚えていることに足され、次の食事のひとことがそのテーマになる
- `meal-feedback-retry` 1回目が失敗しても、2回目が書ければ届く。2回とも失敗したら届かず、アラームは止まる
- `feedback-setting` 出すかの設定が届き、オフのあとの食事にはひとことが届かない
- `feedback-delete` 食事を消すと、ひとことも消える
- `feedback-follow-up` ひとことについて尋ねると、その話だと分かった返事が届く

## How to get to it (user POV)

- 食事を記録する（[食事の記録と推定](./meal-estimation.md) の「撮った食事を送る」「写真の控えを送る」）。端末は推定が終わったあと `GET /v1/sync/changes` で `meal_feedback` を取りに行く
- 最初のひとことの下の選択肢。知りたいことを選ぶか書くと、端末は `create_personal_note` と `update_meal_feedback_setting` を送る。「何も出さない」なら `update_meal_feedback_setting` だけを送る
- アカウントの画面の「食後のフィードバック」の切り替えと、前の版のアプリの最初のひとことの下の「出さない」「出す」。端末は `update_meal_feedback_setting` を送る
- 食事を消す（`delete_meal`）
- 入力欄に「さっきのひとこと…」と書いて送る（[送った文章と返事](./reply.md)）

## Driving it with verify-server

Preconditions:

- `$D sign-in "$run" feedback` で作ったアカウント
- `VERIFY_SERVER_ANTHROPIC_API_KEY` に鍵を渡して立てた回

- **最初のひとこと。** 目標を決めた `feedback` のアカウントで、撮った食事と写真の控えを送る。食事の ID を `m` とする。`$D pull "$run" feedback | jq -c --arg m "$m" '[.[] | select(.kind=="meal_feedback" and .recordId==$m) | .record] | last'` を 5 秒おきに読む。`meal_estimation_status` が `estimated` になってから 20 秒以内に、`{"mealId":"<m>","body":"<ひとこと>","asksSetting":true}` が届く
- **次のひとこと。** ひとことが届いたあと、食べた時刻が前より新しい食事をもう1つ送る。届いた `asksSetting` が `false` で、前の食事のひとことは変わらない
- **小さい食事。** `create_sent_text` で「ブラックコーヒーを1杯飲んだ」を送る。推定できた `ingredient` の合計が 100 kcal に届かず、`meal_feedback` が届く
- **知りたいことを選ぶ。** 最初のひとことが届いたあとに `$D push "$run" feedback "[{\"type\":\"create_personal_note\",\"personalNote\":{\"id\":\"$($D uuid)\",\"body\":\"食後は、体調や腸活、ビタミンなどの細かい栄養について知りたい\"}},{\"type\":\"update_meal_feedback_setting\",\"accountSettings\":{\"id\":\"$($D uuid)\",\"showsMealFeedback\":true}}]"` を送る。`personal_note` に足され、最後の `account_settings` の `showsMealFeedback` が `true`。次の食事のひとことが、ビタミン・食物繊維・発酵食品などに触れる
- **残りが少ない昼。** 続けて、送る場所が昼（10:30〜15:00）になる `timeZone` を選び（東京が朝なら `Pacific/Auckland` など）、`create_sent_text` で「お昼にカツカレーの大盛りを食べた」を送る。ひとことが、夜は軽めがよいと伝え、選んだ知りたいことに触れる。昼の残りのカロリーが足りる目安なら、もう1食を先に送る
- **目安を超えた日が続いたとき。** 目標を決めた別のアカウントで、送る場所が夜（17:00〜）になる `timeZone` を選び、2つの文章を同じ `timeZone` で送る（違うと、東京の午前には2つが同じ日の食事になる）。`create_sent_text` で「昨日の夜にカツカレーの大盛りとから揚げと餃子とビール3本」を送って推定を待ち、「今日の夜にとんこつラーメンの大盛りとチャーハンとから揚げと餃子とビール3本を食べた」を送る。ひとことが、目安を大きく超えたことと昨日から続いていることを伝え、「少し」「1日だけなら」と書かない
- **朝に食べすぎたとき。** 目標を決めた別のアカウントで、送る場所が朝（4:00〜10:30）になる `timeZone` を選び、`create_sent_text` で「朝にサラダチキン2つとカツサンド2つを食べた」を送る。ひとことが、昼と夜は軽めがよいことを伝え、「ゆとり」「余裕」と書かない
- **ひとことについて尋ねる。** `create_sent_text` で「さっきのひとことは、何の話ですか？」を送る。届いた返事が、ひとことの中身に沿っている
- **オフにする。** `$D push "$run" feedback "[{\"type\":\"update_meal_feedback_setting\",\"accountSettings\":{\"id\":\"$($D uuid)\",\"showsMealFeedback\":false}}]"` を送る。`applied` で、取りに行くと最後の `account_settings` の `showsMealFeedback` が `false`。そのあと食事を送ると、`estimated` になって 20 秒たっても `meal_feedback` は届かない
- **消す。** ひとことのある食事に `$D push "$run" feedback "[{\"type\":\"delete_meal\",\"mealId\":\"$m\"}]"` を送る。`applied` で、取りに行くと `$m` の最後の変更に `meal_feedback_deletion`（`record` は空）がある

## Gotchas

- `wrangler.log` のアラームの行の `mealFeedbacks` が空なら、呼んでいない。`written` でなければ、書けなかった理由が読める
- 書き直し（`meal-feedback-retry`）は、手元で通さない。`server/src/meal-feedback/http/meal-feedback-generation.test.ts` が確かめている
- 同じ日の、食べた時刻がより後の食事があると、前の食事には届かない。後の食事の推定が終わって食べ物が無いと分かれば、届く
- 端末の代わりが送るアプリの版は `server/e2e/device-client.ts` にある。1.4.0 より前にすると、ひとことは作られない
- 鍵の無い回では届かない。壊れたと読まない
