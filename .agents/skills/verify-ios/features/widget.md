# ウィジェット

ホーム画面とロック画面に、今日の kcal と P・F・C が目安のどこまで来たかを置き、中くらいの大きさでは「撮る」「体重」から記録を始める。中身はアプリが同期を終えたときと日付が変わったときに新しくなる。サインアウトすると前のアカウントの数字は残らない。

## Sub-features

- `widget-today-remaining` 目安までの残りの kcal と、P・F・C それぞれの棒と残りの g が出る。「目安どおり」「届いた」「超過」の出方は、アプリの今日の残りと同じ
- `widget-lock-screen` ロック画面に、残りの kcal と P・F・C の棒が、丸と横長に出る（丸は超えた日に「+」を付け、g は横長だけ。目安どおりの kcal は丸で、目安に届いた P・F・C の g は横長で、チェックの絵と食べた量になる）
- `widget-eaten-without-goal` 目標を立てる前は、残りの代わりに食べた kcal と P・F・C の g が出て、棒は出ない
- `widget-weight-unrecorded` 今日の体重がまだなら、体重計の絵と「未記録」が出る（ロック画面には出ない）
- `widget-quick-start-weight` 中くらいの「体重」から体重の入力が開く
- `widget-quick-start-camera` 中くらいの「撮る」からカメラを出す
- `control-start-camera` コントロールの「撮る」を押すと、アプリが開いてカメラを出す
- `control-start-weight` コントロールの「体重」を押すと、アプリが開いて体重の入力が出る

## How to get to it (user POV)

- ホーム画面を長押ししてウィジェットを足し、nu-tori の「今日の残り」を置く
- ロック画面を長押しして、丸か横長のウィジェットを置く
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
- **体重の未記録（`widget-weight-unrecorded`）。** UI テストは無い。上の「手で見るとき」で小を置く。場面には月曜の体重だけがあるので、月曜でなければ「未記録」が出る
- **「撮る」（`widget-quick-start-camera`・`control-start-camera`）。** UI テストは、ボタンがあることだけを見る。上の「手で見るとき」で中のウィジェットとコントロールセンターに置いて押すと、アプリが開いて差し替えたカメラ（`camera-panel`）が出る
- **目標を立てる前（`widget-eaten-without-goal`）。** UI テストは無い。`$S/launch.sh "$run" signed-in meal-estimation UI_TEST_PICKED_PHOTOS=1` に上と同じ `UI_TEST_NOW` を足して開き、写真を送って推定が届いてから小を置く。「食べた」と kcal、P・F・C の g が出る

## Gotchas

- 場面で開いたアプリでは、「撮る」を押すと差し替えたカメラ（`UITestCamera`）が出る。場面を渡さずに開いたアプリはシミュレーターにカメラが無いので、押しても何も出ない
- ロック画面の丸と横長は、ホーム画面と同じ `TodayWidget` の `accessoryCircular` と `accessoryRectangular`。置く操作は UI テストから辿れないので、ロック画面を長押しして確かめる
- ウィジェットの日付は端末の今なので、場面の今日を端末の今日とそろえる（UI テストは `now: .at(Date())`、手で開くときは `UI_TEST_NOW`）。そろえないと数字が「—」になる
- ロック画面を長押ししてもシミュレーターの UI テストでは「カスタマイズ」が出ない。ロック画面の下のボタンと、ロック中に押したときの動きは実機で確かめる
- コントロールはシンボルの画像しか描かないので、「体重」のアイコンはウィジェットの `WeightScale` と同じ絵をシンボルにした `WeightScaleSymbol`。絵を変えるときは両方を変える
- コントロールの「撮る」の絵は、iPhone のカメラのボタンと見分けられるように、撮影の枠の中にお茶碗を描いた `MealPhotoSymbol`
