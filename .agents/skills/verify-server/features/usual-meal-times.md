# いつもの食事の時刻と、食事と体重の通知の設定

食事を続けて記録すると、サーバーが朝・昼・夜ごとのいつもの時刻を学んで届ける。端末はその時刻から、食事の通知を予約する。食事の通知と体重の通知は別々にオンオフを選べ、ほかの端末にも届く。

## Sub-features

- `usual-meal-times-learned` 同じ時間帯に3日記録すると、その時間帯のいつもの時刻が届く
- `usual-meal-times-gone` 食事を消して3日に満たなくなると、無くなったことが届く
- `meal-reminder-setting` 食事の通知のオンオフが届き、食後のフィードバックの設定は変わらない
- `weight-reminder-setting` 体重の通知のオンオフが届き、食事の通知の設定は変わらない

## How to get to it (user POV)

- 食事を記録する・時刻を直す・消す。取りに行く変更で `usual_meal_times` か `usual_meal_times_absence` を受け取る（食事は [食事の記録と推定](./meal-estimation.md)）
- アカウントの画面の「食事の通知」を切り替える、届いた通知の長押しで「食事の通知をオフにする」を押す。端末は `update_meal_reminder_setting` を送る
- 同じく「体重の通知」を切り替える、長押しで「体重の通知をオフにする」を押す。端末は `update_weight_reminder_setting` を送る

## Driving it with verify-server

Preconditions:

- `$D sign-in "$run" mealtimes` で作ったアカウント

- **2日では学ばない。** 次を定めてから、`$D push "$run" mealtimes "[$(create $a $(at 3 12:10)),$(create $b $(at 2 12:30))]"` を送る。`applied` で、`$D pull "$run" mealtimes | jq -c '.[] | select(.kind|startswith("usual_meal_times")) | {kind, record}'` を読むと `usual_meal_times_absence` が届く

  ```bash
  a=$($D uuid); b=$($D uuid); c=$($D uuid); now=$(date +%s)000
  at() { echo "$(TZ=Asia/Tokyo date -d "$1 days ago $2" +%s)000"; }
  create() { echo "{\"type\":\"create_meal\",\"meal\":{\"id\":\"$1\",\"eatenAt\":$2,\"eatenAtUtcOffsetSeconds\":32400,\"sentAt\":$now,\"sentTimeZone\":\"Asia/Tokyo\",\"entryMethod\":\"picked\",\"photos\":[{\"id\":\"$($D uuid)\"}]}}"; }
  ```
- **3日で学ぶ（`usual-meal-times-learned`）。** 続けて `$D push "$run" mealtimes "[$(create $c $(at 1 12:50))]"` を送る。取りに行くと `usual_meal_times` が届き、`times` は `lunch` の1つで、`minuteOfDay` が中央値の `750`（12:30）
- **無くなる（`usual-meal-times-gone`）。** 続けて `$D push "$run" mealtimes "[{\"type\":\"delete_meal\",\"mealId\":\"$b\"}]"` を送る。取りに行くと `usual_meal_times_absence` が届く
- **食事の通知を切る（`meal-reminder-setting`）。** `$D push "$run" mealtimes "[{\"type\":\"update_meal_reminder_setting\",\"accountSettings\":{\"id\":\"$($D uuid)\",\"remindsMeals\":false}}]"` を送る。`applied` で、取りに行くと最後の `account_settings` の `remindsMeals` が `false`
- **体重の通知を切る（`weight-reminder-setting`）。** 続けて `$D push "$run" mealtimes "[{\"type\":\"update_weight_reminder_setting\",\"accountSettings\":{\"id\":\"$($D uuid)\",\"remindsWeight\":false}}]"` を送る。取りに行くと最後の `account_settings` は `remindsWeight` が `false` で、`remindsMeals` も `false` のまま

## Gotchas

- 推定が進まない回でも、食事を受け取った時点で学ぶ。写真の控えも鍵も要らない
- 時間帯は食べた土地の時刻で決まる。`date` は `TZ=Asia/Tokyo` を付ける
- 食事を記録した日の半分に満たない時間帯は、3日あっても学ばない。ほかの食事を記録したアカウントで回さない
