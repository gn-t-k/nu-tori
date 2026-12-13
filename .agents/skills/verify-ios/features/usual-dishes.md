# いつもの料理

いつもの料理が届いていると、入力欄の丸の並び（撮る・写真・体重）の右に「いつもの料理」の丸が出る。体重の丸と同じく、書いているあいだは隠れ、サブスクリプション切れのあいだは撮る・写真と同じく押せない。押すとハーフシートが開き、行を押して何品でも選び、「記録（n品）」を押すと、推定せずに選んだ料理の写しで1つの食事ができ、タイムラインの一番下に写真のない食事のカードが出る。シートの上の「名前で絞る」を押すとキーボードが出て、名前で候補を絞れる。

## Sub-features

- `usual-dish-meal-create` いつもの料理を選ぶと、推定せずに写しの食事のカードがタイムラインの一番下に出る
- `usual-dishes-filter` 名前で絞ると、上から 20 件の外の料理も出る
- `usual-dishes-button-hidden` 候補が無いあいだと書いているあいだは、丸が出ない
- `usual-dishes-button-disabled` サブスクリプション切れのあいだは、丸が押せない

## How to get to it (user POV)

- 入力欄の「いつもの料理」（`composer-usual-dishes`）を押し、シートで行（`usual-dish-row`）を選んで「記録（n品）」（`usual-dishes-record`）を押す
- シートの検索欄「名前で絞る」を押して打つ
- 入力欄の丸の並びを見る

## Driving it with verify-ios

Preconditions:

- なし（場面が、推定できた料理と、その料理の並びのいつもの料理を作る）

- **選んで記録する（`usual-dish-meal-create`）。** `$S/ui-test.sh RecordUsualDishMealUITests`
- **電波が無くても出る（`usual-dish-meal-create`）。** `$S/ui-test.sh RecordUsualDishMealOfflineUITests`
- **名前で絞る（`usual-dishes-filter`）。** `$S/ui-test.sh FilterUsualDishesUITests`
- **丸が出ない（`usual-dishes-button-hidden`）。** `$S/ui-test.sh ShowUsualDishesAfterEstimationUITests`。書いているあいだは `$S/ui-test.sh HideUsualDishesWhileWritingUITests`
- **丸が押せない（`usual-dishes-button-disabled`）。** `$S/ui-test.sh DisableUsualDishesWhileSubscriptionExpiredUITests`
- **いちばん大きな文字（`usual-dish-meal-create`）。** `$S/ui-test.sh OpenUsualDishesAtLargestTextUITests`
- **手で見るとき。** `$S/launch.sh "$run" signed-in usual-dishes` で開き、`composer-usual-dishes` を押す。`usual-dishes-learning` に `UI_TEST_PICKED_PHOTOS=1` を足して開くと料理の無いアカウントになり、`composer-photos` を押して推定が届くと丸が出る

## Gotchas

- 場面のプロテインは、昨日の食事のカードにも出る。いつもの料理から記録したカードは、2品の名前と kcal の組で見分ける
