# いつもの料理

ユーザーが記録した料理から、サーバーがいつもの料理を学ぶ。いちばん新しい食事から 28 日のあいだに記録した料理を名前でまとめ、記録した回数の多い順に、名前ごとにいちばん新しい料理の ID が並んで届く。推定を待っている料理、料理なし・推定できなかった料理、消した料理は入らない。候補が無くなると、無くなったことが届く。

## Sub-features

- `usual-dishes-learned` 記録した料理から、いつもの料理が学ばれて届く
- `usual-dishes-gone` 候補が無くなると、無くなったことが届く

## How to get to it (user POV)

- 食事を撮る・選ぶ・書いて送る。端末は `create_meal`・`create_sent_text` を送り、取りに行く変更で `usual_dishes` を受け取る（食事と推定は [食事の記録と推定](./meal-estimation.md)）
- 料理の名前を直す（`update_dish`）、料理を消す（`delete_dish`）、食事を消す（`delete_meal`）と、取りに行く変更で出し直した `usual_dishes` を受け取る

## Driving it with verify-server

Preconditions:

- `$D sign-in "$run" usual` で作ったアカウント
- `VERIFY_SERVER_ANTHROPIC_API_KEY` に開発用のワークスペースの鍵を渡して立てた回（推定できた料理が要る）

- **推定できた食事を2つ作る。** [食事の記録と推定](./meal-estimation.md) の「撮った食事を送る」と「写真の控えを送る」を、アカウント `usual` で、写真を `server/e2e/photos/oyakodon.jpg` にして2回通す（2回目は `eatenAt` を `now` にして1回目より新しくする）。それぞれ `meal_estimation_status` が `estimated` になるまで読む
- **学んだいつもの料理を読む。** `$D pull "$run" usual | jq -c '.[] | select(.kind|startswith("usual_dishes")) | {kind, recordId, record}'` を読む。取りに行くと `usual_dishes` の変更が届き、`dishIds` に、名前ごとのいちばん新しい料理の ID が、28 日の回数の多い順（同じ回数なら新しい順）に並ぶ。両方の食事にある名前（親子丼など）は2つ目の食事の料理の ID で先に、片方にしかない名前はそのあとに並ぶ。`recordId` は全部 0 の UUID
- **推定を待っている料理は入らない。** 2つ目の食事の親子丼の ID を `$k` として、`$D push "$run" usual "[{\"type\":\"update_dish\",\"dishId\":\"$k\",\"name\":\"カツ丼\"}]"` を送る。`applied` で、すぐ取りに行くと `dishIds` から `$k` が消え、親子丼は1つ目の食事の料理の ID になる。推定し直しが `estimated` になってから取りに行くと、`$k` が並びに戻る
- **消した料理は入らない。** 2つ目の食事の料理のうち、`$k` でなく、名前が両方の食事にあるものを1つ `$x` として `$D push "$run" usual "[{\"type\":\"delete_dish\",\"dishId\":\"$x\"}]"` を送る。`applied` で、取りに行くと `dishIds` から `$x` が消え、同じ名前の1つ目の食事の料理の ID になる。`$k` のほかに両方の食事にある名前が無いときは、2つ目の食事にしか無い料理を `$x` にする。そのときは `$x` の名前が並びから消える
- **候補が無くなる。** 2つの食事の ID を `$m`・`$m2` として、`$D push "$run" usual "[{\"type\":\"delete_meal\",\"mealId\":\"$m\"},{\"type\":\"delete_meal\",\"mealId\":\"$m2\"}]"` を送る。`applied` で、取りに行くと `usual_dishes_absence`（`record` は空、`recordId` は全部 0 の UUID）が届く

## Gotchas

- 同じ回数で同じ食事の料理どうしの並びは決めていない。並びを確かめるときは、回数か食事の時刻が違う料理で比べる
- 推定は Durable Object のアラームで進むので、写真の控えを送った直後には `usual_dishes` は変わらない。推定の状態が `estimated` になってから読む
- 推定の結果は本物のモデルが出すので、同じ写真でも料理の名前が回ごとに揺れる（漬物と大根の浅漬け など）。揺れた名前は別の料理として並ぶ
- 食事を作っただけでも `usual_dishes` の変更は届く。料理がまだ無ければ `usual_dishes_absence` になる
