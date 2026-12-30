# ウィジェット

ホーム画面とロック画面に今日の1日の丸と残りの kcal を置き、中くらいの大きさでは「撮る」「体重」から記録を始める。中身はアプリが同期を終えたときと日付が変わったときに新しくなる。サインアウトすると前のアカウントの数字は残らない。

## Sub-features

- `widget-today-ring` 今日の1日の丸と、目安までの残り kcal が出る
- `widget-eaten-without-goal` 目標を立てる前は、残りの代わりに食べた kcal が出る
- `widget-weight-unrecorded` 今日の体重がまだなら「体重 未記録」と出る
- `widget-quick-start-weight` 中くらいの「体重」から体重の入力が開く
- `widget-quick-start-camera` 中くらいの「撮る」からカメラを出す
- `control-start-camera` コントロールの「撮る」を押すと、アプリが開いてカメラを出す
- `control-start-weight` コントロールの「体重」を押すと、アプリが開いて体重の入力が出る

## How to get to it (user POV)

- ホーム画面を長押ししてウィジェットを足し、nu-tori の「今日の1日の丸」を置く
- ロック画面を長押しして、同じ丸のウィジェットを置く
- 中くらいのウィジェットの「体重」「撮る」を押す
- ロック画面を長押しして「カスタマイズ」を押し、下の2つのボタンを nu-tori の「撮る」「体重」に入れ替える。ロック中に押すと、ロックを解除したあとにアプリが開く
- コントロールセンターの編集で「コントロールを追加」から、またはアクションボタンの設定で「コントロール」から、nu-tori の「撮る」「体重」を選ぶ

## Driving it with verify-ios

Preconditions:

- アプリを一度開いて同期が終わっている（場面 `signed-in` / `previous-day`）

- **体重のボタンと同じ URL。** `$S/ui-test.sh OpenWeightEntryFromQuickStartUITests`
- **ホーム画面の小。** `$S/ui-test.sh ShowTodayWidgetOnHomeUITests`
- **ホーム画面の中と体重。** `$S/ui-test.sh ShowTodayWidgetMediumOnHomeUITests`
- **コントロールセンターの体重。** `$S/ui-test.sh OpenWeightEntryFromControlCenterUITests`
- **手で見るとき。** `$S/launch.sh "$run" signed-in weekly-review UI_TEST_NOW="$(TZ=Asia/Tokyo date +%Y-%m-%dT%H:%M)"` で開いたあと、ホームに戻ってウィジェットを置く。「あと」と残りの kcal が出る
- **体重 未記録（`widget-weight-unrecorded`）。** UI テストは無い。上の「手で見るとき」で小を置く。場面には月曜の体重だけがあるので、月曜でなければ「体重 未記録」が出る
- **「撮る」（`widget-quick-start-camera`・`control-start-camera`）。** UI テストは、ボタンがあることだけを見る。上の「手で見るとき」で中のウィジェットとコントロールセンターに置いて押すと、アプリが開いて差し替えたカメラ（`camera-panel`）が出る
- **目標を立てる前（`widget-eaten-without-goal`）。** UI テストは無い。`$S/launch.sh "$run" signed-in meal-estimation UI_TEST_PICKED_PHOTOS=1` に上と同じ `UI_TEST_NOW` を足して開き、写真を送って推定が届いてから小を置く。「食べた」と kcal が出る

## Gotchas

- 場面で開いたアプリでは、「撮る」を押すと差し替えたカメラ（`UITestCamera`）が出る。場面を渡さずに開いたアプリはシミュレーターにカメラが無いので、押しても何も出ない
- ロック画面の丸は、ホーム画面と同じ `TodayWidget` の `accessoryCircular`。置く操作は UI テストから辿れないので、ロック画面を長押しして確かめる
- ウィジェットの日付は端末の今なので、場面の今日を端末の今日とそろえる（UI テストは `now: .at(Date())`、手で開くときは `UI_TEST_NOW`）。そろえないと空の丸になる
- ロック画面を長押ししてもシミュレーターの UI テストでは「カスタマイズ」が出ない。ロック画面の下のボタンと、ロック中に押したときの動きは実機で確かめる
- コントロールはシンボルの画像しか描かないので、「体重」のアイコンはウィジェットの `WeightScale` と同じ絵をシンボルにした `WeightScaleSymbol`。絵を変えるときは両方を変える
- コントロールの「撮る」の絵は、iPhone のカメラのボタンと見分けられるように、撮影の枠の中にお茶碗を描いた `MealPhotoSymbol`
