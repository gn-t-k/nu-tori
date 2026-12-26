# いつもの料理

いつもの料理が届いていると、入力欄の「食事を追加」の丸のメニューに「いつもの料理を選ぶ」が出る。サブスクリプション切れのあいだは「食事を追加」の丸が押せず、選べない。選ぶとハーフシートが開き、行を押して何品でも選び、「記録（n品）」を押すと、推定せずに選んだ料理の写しで1つの食事ができ、タイムラインの一番下に写真のない食事のカードが出る。シートの上の「名前で絞る」を押すとキーボードが出て、名前で候補を絞れる。

シートを開かずに、入力欄からも記録できる。書く欄を押すと、欄の上のプリセットの代わりに、いつもの料理の候補が横に並ぶ。候補を押すと入力欄の枠の中に載り、送ると、載せた料理で1つの食事ができる。書く欄に打つと、名前か、漢字の名前の読みで候補を絞れる。

## Sub-features

- `usual-dish-meal-create` いつもの料理を選ぶと、推定せずに写しの食事のカードがタイムラインの一番下に出る
- `usual-dishes-filter` 名前で絞ると、上から 20 件の外の料理も出る
- `usual-dishes-composer-record` 書く欄を押して出る候補を押すと入力欄に載り、「×」で外せて、送ると1つの食事のカードが出る。打つと、名前と読みで絞れる
- `usual-dishes-composer-text` 料理を載せて文も書いて送ると、料理の食事のあとに、文が文章として送られる
- `usual-dishes-composer-photo` 料理を載せてから写真も載せて送ると、料理の食事と、文を添えた写真の食事が別々に出る
- `usual-dishes-item-hidden` 候補が無いあいだは、メニューに出ない
- `usual-dishes-unavailable` サブスクリプション切れのあいだは、「食事を追加」の丸が押せず選べない

## How to get to it (user POV)

- 入力欄の「食事を追加」（`composer-add-meal`）を押してメニューの「いつもの料理を選ぶ」（`composer-usual-dishes`）を押し、シートで行（`usual-dish-row`）を選んで「記録（n品）」（`usual-dishes-record`）を押す
- シートの検索欄「名前で絞る」を押して打つ
- 書く欄（`composer-field`）を押し、上に並ぶ候補（`composer-usual-dish-suggestion`）を押して入力欄に載せ、「送る」（`composer-send`）を押す。載せた料理（`composer-usual-dish`）は、右の「×」（`composer-usual-dish-remove`）で外す
- 「食事を追加」のメニューの並びを見る

## Driving it with verify-ios

Preconditions:

- なし（場面が、推定できた料理と、その料理の並びのいつもの料理を作る）

- **選んで記録する（`usual-dish-meal-create`）。** `$S/ui-test.sh RecordUsualDishMealUITests`
- **電波が無くても出る（`usual-dish-meal-create`）。** `$S/ui-test.sh RecordUsualDishMealOfflineUITests`
- **名前で絞る（`usual-dishes-filter`）。** `$S/ui-test.sh FilterUsualDishesUITests`
- **入力欄の候補から記録する（`usual-dishes-composer-record`）。** `$S/ui-test.sh RecordUsualDishesFromComposerUITests`
- **文も一緒に送る（`usual-dishes-composer-text`）。** UI テストは無い。`$S/launch.sh "$run" signed-in usual-dishes` で開き、`composer-field` を押して候補の「プロテイン」を押し、「おいしかった」と打って `composer-send` を押す。プロテインだけの食事のカードの下に「おいしかった」の吹き出しが出て、入力欄が空になる
- **写真も一緒に送る（`usual-dishes-composer-photo`）。** UI テストは無い。同じ場面で候補の「プロテイン」を載せ、`composer-add-meal` の「写真を撮る」で撮って `camera-use` を押すと、入力欄に料理と写真が並び、候補は出ない。「大盛り」と打って送ると、プロテインの食事のカードと、「大盛り」の出た写真の食事のカードが出る
- **メニューに出ない（`usual-dishes-item-hidden`）。** `$S/ui-test.sh ShowUsualDishesAfterEstimationUITests`
- **選べない（`usual-dishes-unavailable`）。** `$S/ui-test.sh DisableUsualDishesWhileSubscriptionExpiredUITests`
- **いちばん大きな文字（`usual-dish-meal-create`）。** `$S/ui-test.sh OpenUsualDishesAtLargestTextUITests`
- **入力欄のいちばん大きな文字（`usual-dishes-composer-record`）。** UI テストは無い。この回のシミュレーターの文字を `xcrun simctl ui <UDID> content_size accessibility-extra-extra-extra-large` でいちばん大きくし、上の「文も一緒に送る」の場面を開いて、候補を2つ載せる。候補と載せた料理がどちらも1行のまま横に送れ、名前と「×」が重ならない
- **手で見るとき。** `$S/launch.sh "$run" signed-in usual-dishes` で開き、`composer-add-meal` を押してメニューの「いつもの料理を選ぶ」を押す。`usual-dishes-learning` に `UI_TEST_PICKED_PHOTOS=1` を足して開くと料理の無いアカウントになり、メニューの「写真を選ぶ」を押して推定が届くと、メニューに「いつもの料理を選ぶ」が出る

## Gotchas

- 場面のプロテインは、昨日の食事のカードにも出る。いつもの料理から記録したカードは、2品の名前と kcal の組で見分ける
