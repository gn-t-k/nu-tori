# いつもの料理

ユーザーが記録した料理から、サーバーがいつもの料理を学ぶ。いちばん新しい食事から 28 日のあいだに記録した料理を名前でまとめ、記録した回数の多い順に、名前ごとにいちばん新しい料理の ID が並んで届く。推定を待っている料理、料理なし・推定できなかった料理、消した料理は入らない。候補が無くなると、無くなったことが届く。いつもの料理を選んで記録すると、推定せずに、元の料理の今の中身を写した食事ができる。写しは元と切り離したふつうの料理で、元を直しても変わらない。元の材料が変わっていたら受け付けない。

## Sub-features

- `usual-dishes-learned` 記録した料理から、いつもの料理が学ばれて届く
- `usual-dishes-gone` 候補が無くなると、無くなったことが届く
- `usual-dish-meal-create` いつもの料理を選ぶと、推定せずに写しの食事ができる
- `usual-dish-meal-independent` 写したあとに元を直しても、写しは変わらない
- `usual-dish-meal-source-changed` 元の材料が変わっていたら、受け付けずに1行出す

## How to get to it (user POV)

- 食事を撮る・選ぶ・書いて送る。端末は `create_meal`・`create_sent_text` を送り、取りに行く変更で `usual_dishes` を受け取る（食事と推定は [食事の記録と推定](./meal-estimation.md)）
- 料理の名前を直す（`update_dish`）、料理を消す（`delete_dish`）、食事を消す（`delete_meal`）と、取りに行く変更で出し直した `usual_dishes` を受け取る
- いつもの料理を選んで記録する。端末は `create_usual_dish_meal` を送る（シートで選んだ料理ごとに、写す元の料理と今の材料の ID と、写しに振った ID の対）
- 食事の画面・料理の画面で元の料理の量を直す。端末は `update_dish` を送る
- ほかの端末で元の料理を消したあと、古いキャッシュのまま記録する。端末は `create_usual_dish_meal` を送る

## Driving it with verify-server

Preconditions:

- `$D sign-in "$run" usual` で作ったアカウント
- `VERIFY_SERVER_ANTHROPIC_API_KEY` に開発用のワークスペースの鍵を渡して立てた回（推定できた料理が要る）

- **推定できた食事を2つ作る。** [食事の記録と推定](./meal-estimation.md) の「撮った食事を送る」と「写真の控えを送る」を、アカウント `usual` で、写真を `server/e2e/photos/oyakodon.jpg` にして2回通す（2回目は `eatenAt` を `now` にして1回目より新しくする）。それぞれ `meal_estimation_status` が `estimated` になるまで読む
- **学んだいつもの料理を読む。** `$D pull "$run" usual | jq -c '.[] | select(.kind|startswith("usual_dishes")) | {kind, recordId, record}'` を読む。取りに行くと `usual_dishes` の変更が届き、`dishIds` に、名前ごとのいちばん新しい料理の ID が、28 日の回数の多い順（同じ回数なら新しい順）に並ぶ。両方の食事にある名前（親子丼など）は2つ目の食事の料理の ID で先に、片方にしかない名前はそのあとに並ぶ。`recordId` は全部 0 の UUID
- **推定を待っている料理は入らない。** 2つ目の食事の親子丼の ID を `$k` として、`$D push "$run" usual "[{\"type\":\"update_dish\",\"dishId\":\"$k\",\"name\":\"カツ丼\"}]"` を送る。`applied` で、すぐ取りに行くと `dishIds` から `$k` が消え、親子丼は1つ目の食事の料理の ID になる。推定し直しが `estimated` になってから取りに行くと、`$k` が並びに戻る
- **消した料理は入らない。** 2つ目の食事の料理のうち、`$k` でなく、名前が両方の食事にあるものを1つ `$x` として `$D push "$run" usual "[{\"type\":\"delete_dish\",\"dishId\":\"$x\"}]"` を送る。`applied` で、取りに行くと `dishIds` から `$x` が消え、同じ名前の1つ目の食事の料理の ID になる。`$k` のほかに両方の食事にある名前が無いときは、2つ目の食事にしか無い料理を `$x` にする。そのときは `$x` の名前が並びから消える
- **候補が無くなる。** 2つの食事の ID を `$m`・`$m2` として、`$D push "$run" usual "[{\"type\":\"delete_meal\",\"mealId\":\"$m\"},{\"type\":\"delete_meal\",\"mealId\":\"$m2\"}]"` を送る。`applied` で、取りに行くと `usual_dishes_absence`（`record` は空、`recordId` は全部 0 の UUID）が届く

- **いつもの料理を選んで記録する（`usual-dish-meal-create`）。** 前提: いつもの料理が届いている（上の「推定できた食事を2つ作る」）。元にする料理の ID を `$k`、写しの食事・料理・材料の ID を `m=$($D uuid)` などで振り、`$D pull "$run" usual | jq -c --arg k "$k" '[.[] | select(.kind=="ingredient" and .record.dishId==$k) | .record.id]'` で元の今の材料の ID を引いて、材料ごとに `{"ingredientId":<新しい ID>,"sourceIngredientId":<元の ID>}` を並べる。`now=$(date +%s)000` として `$D push "$run" usual "[{\"type\":\"create_usual_dish_meal\",\"meal\":{\"id\":\"$m\",\"eatenAt\":$now,\"eatenAtUtcOffsetSeconds\":32400,\"sentAt\":$now,\"sentTimeZone\":\"Asia/Tokyo\"},\"dishes\":[{\"dishId\":\"$c\",\"sourceDishId\":\"$k\",\"ingredients\":<材料の対の配列>}]}]"` を送る。送ると `applied`。取りに行くと、食事（入口 `usual_dish`）、推定の状態「推定できた」、写しの料理と材料が届き、料理と材料は ID を除いて元の今の値と同じ。推定の回数は減らない。比べるときは、`dish` と `ingredient` の `record` から `id`・`mealId`・`dishId`・`version`・`positionInMeal` を除いて、写しと元を並べる。推定の回数が減らないことは、`$D call "$run" usual GET /v1/e2e/meals/$m/last-estimation-attempt --e2e` が `{"lastEndedAttempt":null}`（推定を始めていない）で読む。元の料理の量と材料の量を直してから写すと、`quantitySource` の `corrected` もそのまま写る
- **元を直しても写しは変わらない（`usual-dish-meal-independent`）。** 上で写した食事があるとき、元の料理 `$k` の量を「料理の量を直す」（[食事の記録と推定](./meal-estimation.md)）と同じ書き込みで直す。`applied` で、取りに行っても写しの料理 `$c` の量は変わらない（`version` も 1 のまま）。続けて `$c` に同じ書き込みを送る（材料の量は `$c` の材料の今の量を同じ割合で変えたもの）と `applied` で、取りに行くと `$c` の `quantity` が直した量、`quantitySource` が `corrected`、`version` が 2 になり、写しの材料が比例した量で届く
- **元の材料が変わっていたら受け付けない（`usual-dish-meal-source-changed`）。** 前提: 元の料理を消した書き込みが、記録した端末にまだ届いていない（同じアカウントで、元の料理 `$y` を `$D push "$run" usual "[{\"type\":\"delete_dish\",\"dishId\":\"$y\"}]"` で消し、消す前に引いた材料の ID のまま写す）。`$y` を写す `create_usual_dish_meal` を送ると、`push` は `rejected（理由: source_changed）` を1行出して 1 で終わり、`requests.log` の応答に `current` の `meal_deletion` が添えられる。取りに行くと、写しの食事・料理・材料は削除で届く（`meal_deletion`・`dish_deletion`・`ingredient_deletion`）

## Gotchas

- 同じ回数で同じ食事の料理どうしの並びは決めていない。並びを確かめるときは、回数か食事の時刻が違う料理で比べる
- 推定は Durable Object のアラームで進むので、写真の控えを送った直後には `usual_dishes` は変わらない。推定の状態が `estimated` になってから読む
- 推定の結果は本物のモデルが出すので、同じ写真でも料理の名前が回ごとに揺れる（漬物と大根の浅漬け など）。揺れた名前は別の料理として並ぶ
- 食事を作っただけでも `usual_dishes` の変更は届く。料理がまだ無ければ `usual_dishes_absence` になる
- `create_usual_dish_meal` の材料は、元の今の材料を全部並べる。一部だけ、または推定し直しで置き換わる前の材料を並べると `source_changed` で断られる。元の料理の名前を直して推定し直しを待っているあいだに写しても `source_changed` になる
- 写しの ID は毎回新しく振る。使った ID（消した料理の ID を含む）を写しに振り直すと、印を残さずに `out_of_range` で断られる
