# いつもの料理

いつもの料理が届いていると、入力欄の「食事を追加」の丸のメニューに「いつもの料理を選ぶ」が出る。サブスクリプション切れのあいだは「食事を追加」の丸が押せず、選べない。選ぶとハーフシートが開き、行を押して何品でも選び、「記録（n品）」を押すと、推定せずに選んだ料理の写しで1つの食事ができ、タイムラインの一番下に写真のない食事のカードが出る。シートの上の「名前で絞る」を押すとキーボードが出て、名前で候補を絞れる。

## Sub-features

- `usual-dish-meal-create` いつもの料理を選ぶと、推定せずに写しの食事のカードがタイムラインの一番下に出る
- `usual-dishes-filter` 名前で絞ると、上から 20 件の外の料理も出る
- `usual-dishes-composer-record` 書く欄を押して出る候補を押すと入力欄に載り、「×」で外せて、送ると1つの食事のカードが出る。載せているあいだは、入力欄の上の今日の残り（`today-intake`）が開き、送ったあとの残りが P・F・C の g と一緒に出る。外すか送ると1行に戻る。打つと、名前と読みで絞れる
- `usual-dishes-composer-text` 料理を載せたまま文も書ける。送ると、料理の食事のカードと、書いた文の吹き出しが別々に出る
- `meal-repeat` 食事のカードを長押しして「同じものを記録」を押すと、その食事の料理が全部入力欄に載り、送ると同じ料理の食事のカードが一番下に出る。写せない料理がある食事と、サブスクリプション切れのあいだは出ない
- `usual-dishes-item-hidden` 候補が無いあいだは、メニューに出ない
- `usual-dishes-unavailable` サブスクリプション切れのあいだは、「食事を追加」の丸が押せず選べない

## How to get to it (user POV)

- 入力欄の「食事を追加」（`composer-add-meal`）を押してメニューの「いつもの料理を選ぶ」（`composer-usual-dishes`）を押し、シートで行（`usual-dish-row`）を選んで「記録（n品）」（`usual-dishes-record`）を押す
- シートの検索欄「名前で絞る」を押して打つ
- 書く欄（`composer-field`）を押し、「食事を追加」の丸の隣に並ぶ候補（`composer-usual-dish-suggestion`）を押して入力欄に載せ、「送る」（`composer-send`）を押す。載せた料理（`composer-usual-dish`）は、右の「×」（`composer-usual-dish-remove`）で外す
- タイムラインの食事のカード（`meal-card`）を長押しし、「同じものを記録」を押して、「送る」（`composer-send`）を押す
- 「食事を追加」のメニューの並びを見る

## Driving it with verify-ios

Preconditions:

- なし（場面が、推定できた料理と、その料理の並びのいつもの料理を作る）

- **選んで記録する（`usual-dish-meal-create`）。** `$S/ui-test.sh RecordUsualDishMealUITests`
- **電波が無くても出る（`usual-dish-meal-create`）。** `$S/ui-test.sh RecordUsualDishMealOfflineUITests`
- **名前で絞る（`usual-dishes-filter`）。** `$S/ui-test.sh FilterUsualDishesUITests`
- **入力欄の候補から記録する（`usual-dishes-composer-record`）。** `$S/ui-test.sh RecordUsualDishesFromComposerUITests`。目標の無い場面なので、送ったあとの残りは次の行のテストで見る
- **載せたまま文を書く（`usual-dishes-composer-text`）。** `$S/ui-test.sh WriteTextWithUsualDishUITests`。テストは書き足すところまでで、送らない。送ったあとは、`$S/launch.sh "$run" signed-in usual-dishes` で開き、候補を載せて文を書き、`composer-send` を押して見る
- **同じ食事を記録する（`meal-repeat`）。** `$S/ui-test.sh RepeatMealUITests`
- **サブスクリプション切れでは出ない（`meal-repeat`）。** `$S/ui-test.sh HideRepeatMealWhileSubscriptionExpiredUITests`
- **メニューに出ない（`usual-dishes-item-hidden`）。** `$S/ui-test.sh ShowUsualDishesAfterEstimationUITests`
- **選べない（`usual-dishes-unavailable`）。** `$S/ui-test.sh DisableUsualDishesWhileSubscriptionExpiredUITests`
- **いちばん大きな文字（`usual-dish-meal-create`）。** `$S/ui-test.sh OpenUsualDishesAtLargestTextUITests`
- **入力欄の大きな文字（`usual-dishes-composer-record`・`meal-repeat`）。** `$S/ui-test.sh AttachUsualDishesAtLargestTextUITests`
- **手で見るとき。** `$S/launch.sh "$run" signed-in usual-dishes` で開き、`composer-add-meal` を押してメニューの「いつもの料理を選ぶ」を押す。`usual-dishes-learning` に `UI_TEST_PICKED_PHOTOS=1` を足して開くと料理の無いアカウントになり、メニューの「写真を選ぶ」を押し、入力欄に載った写真を `composer-send` で送って推定が届くと、メニューに「いつもの料理を選ぶ」が出る

## Gotchas

- 場面のプロテインは、昨日の食事のカードにも出る。いつもの料理から記録したカードは、2品の名前と kcal の組で見分ける
