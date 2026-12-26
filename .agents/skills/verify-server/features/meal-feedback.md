# 食後のフィードバック

ユーザーが食事を記録し、推定が終わると、その食事の下に AI の短いひとことが届く。最初のひとことには、これからも出すかを聞く印が付く。アカウントの画面の「食後のフィードバック」をオフにすると、そのあとの食事には届かない。

## Sub-features

- `feedback-first` 推定が終わった食事に、設定を聞く印の付いたひとことが届く
- `feedback-next` 次の食事のひとことには、設定を聞く印が付かない
- `feedback-setting` 出すかの設定が届き、オフのあとの食事にはひとことが届かない
- `feedback-delete` 食事を消すと、ひとことも消える
- `feedback-follow-up` ひとことについて尋ねると、その話だと分かった返事が届く

## How to get to it (user POV)

- 食事を記録する（[食事の記録と推定](./meal-estimation.md) の「撮った食事を送る」「写真の控えを送る」）。端末は推定が終わったあと `GET /v1/sync/changes` で `meal_feedback` を取りに行く
- 最初のひとことの下の「出さない」「出す」、またはアカウントの画面の「食後のフィードバック」の切り替え。端末は `update_meal_feedback_setting` を送る
- 食事を消す（`delete_meal`）
- 入力欄に「さっきのひとこと…」と書いて送る（[送った文章と返事](./reply.md)）

## Driving it with verify-server

Preconditions:

- `$D sign-in "$run" feedback` で作ったアカウント
- `VERIFY_SERVER_ANTHROPIC_API_KEY` に鍵を渡して立てた回

- **最初のひとこと。** 目標を決めた `feedback` のアカウントで、撮った食事と写真の控えを送る。食事の ID を `m` とする。`$D pull "$run" feedback | jq -c --arg m "$m" '[.[] | select(.kind=="meal_feedback" and .recordId==$m) | .record] | last'` を 5 秒おきに読む。`meal_estimation_status` が `estimated` になってから 20 秒以内に、`{"mealId":"<m>","body":"<ひとこと>","asksSetting":true}` が届く
- **次のひとこと。** ひとことが届いたあと、食べた時刻が前より新しい、別の料理の食事をもう1つ送る（同じ写真では話すことが無く、届かないことがある）。届いた `asksSetting` が `false` で、前の食事のひとことは変わらない
- **ひとことについて尋ねる。** `create_sent_text` で「さっきのひとことは、何の話ですか？」を送る。届いた返事が、ひとことの中身に沿っている
- **オフにする。** `$D push "$run" feedback "[{\"type\":\"update_meal_feedback_setting\",\"accountSettings\":{\"id\":\"$($D uuid)\",\"showsMealFeedback\":false}}]"` を送る。`applied` で、取りに行くと最後の `account_settings` の `showsMealFeedback` が `false`。そのあと食事を送ると、`estimated` になって 20 秒たっても `meal_feedback` は届かない
- **消す。** ひとことのある食事に `$D push "$run" feedback "[{\"type\":\"delete_meal\",\"mealId\":\"$m\"}]"` を送る。`applied` で、取りに行くと `$m` の最後の変更に `meal_feedback_deletion`（`record` は空）がある

## Gotchas

- ひとことの無い食事もある。目標の無い新しいアカウントの1つ目の食事では、カロリーの半分以上を占める料理や材料が無いと話すことが無く、届かない。`wrangler.log` のアラームの行の `mealFeedbacks` が空なら、呼んでいない
- 同じ日の、食べた時刻がより後の食事があると、前の食事には届かない。後の食事の推定が終わるのを待っているあいだも届かない
- 端末の代わりが送るアプリの版は `server/e2e/device-client.ts` にある。1.4.0 より前にすると、ひとことは作られない
- 鍵の無い回では届かない。壊れたと読まない
