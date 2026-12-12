# いつもの料理

いつもの料理が届いていると、入力欄のプリセットの行の先頭に「いつもの料理」のチップが出る。押すとハーフシートが開き、行を押して何品でも選び、「記録（n品）」を押すと、推定せずに選んだ料理の写しで1つの食事ができ、タイムラインの一番下に写真のない食事のカードが出る。シートの上の「名前で絞る」を押すとキーボードが出て、名前で候補を絞れる。

## Sub-features

- `usual-dish-meal-create` いつもの料理を選ぶと、推定せずに写しの食事のカードがタイムラインの一番下に出る
- `usual-dishes-filter` 名前で絞ると、上から 20 件の外の料理も出る
- `usual-dishes-chip-hidden` 候補が無いあいだは、チップが出ない

## How to get to it (user POV)

- 入力欄の「いつもの料理」（`composer-usual-dishes`）を押し、シートで行（`usual-dish-row`）を選んで「記録（n品）」（`usual-dishes-record`）を押す
- シートの「名前で絞る」（`usual-dishes-filter`）を押して打つ
- 入力欄のプリセットの行を見る
- 学ばれ方と、写しの中身がサーバーでどうなるかは、`verify-server` の [いつもの料理](../../verify-server/features/usual-dishes.md)

## Driving it with verify-ios

Preconditions:

- なし（場面が、推定できた料理と、その料理の並びのいつもの料理を作る）

- **選んで記録する（`usual-dish-meal-create`）。** 前提: いつもの料理が届いている。`$S/ui-test.sh RecordUsualDishMealUITests/test_いつもの料理を選んで記録すると写真のない食事のカードが一番下に出ること`。シートが閉じ、タイムラインの一番下に、選んだ料理の写真のない食事のカードが出て、kcal が元の料理と同じ（プロテイン 120 kcal とミックスナッツ 240 kcal で 360 kcal）。開いたときは「記録」が押せず、2品選ぶと「記録（2品）」になる
- **電波が無くても出る（`usual-dish-meal-create`）。** `$S/ui-test.sh RecordUsualDishMealUITests/test_送れないあいだもいつもの料理から記録した食事のカードが出ること`。食事の書き込みが届かない場面でも、同じカードが一番下に出る
- **名前で絞る（`usual-dishes-filter`）。** 前提: いつもの料理が 21 件以上届いている。`$S/ui-test.sh FilterUsualDishesUITests`。開いたときはキーボードが出ず、20 件が並ぶ（20 件目の鶏むね肉のソテーまでで、21 件目のかぼちゃの煮物は無い）。欄を押すとキーボードが出て、打った文字を含む料理だけが並び、21 件目以降の料理も出る（「bcaa」で 22 件目の BCAA ドリンク）。絞っても選んだ料理は選んだまま
- **チップが出ない（`usual-dishes-chip-hidden`）。** 前提: 料理を1つも記録していないアカウント、またはサブスクリプション切れのアカウント。`$S/ui-test.sh HideUsualDishesChipUITests`。「いつもの料理」のチップ（`composer-usual-dishes`）が出ない。料理を1つ記録して取りに行くと出る
- **手で見るとき。** `$S/launch.sh "$run" signed-in usual-dishes` で開き、`composer-usual-dishes` を押す。`usual-dishes-learning` に `UI_TEST_PICKED_PHOTOS=1` を足して開くと料理の無いアカウントになり、`composer-photos` を押して推定が届くとチップが出る

## Gotchas

- 場面のいつもの料理と、料理を記録して学ぶ並びは、偽の同期サーバーの作り物。サーバーの学び方（28 日の範囲、名前のまとめ方、並べ方）は `verify-server` で確かめる
- 場面のプロテインは、昨日の食事のカードにも出る。いつもの料理から記録したカードは、2品の名前と kcal の組で見分ける
