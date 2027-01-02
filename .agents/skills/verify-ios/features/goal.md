# 目標と週の振り返り

目標の無いユーザーは、タイムラインの目標を立てる知らせから向き・期限・目標案を選んで目標を決め、入力欄の上の今日の残りと日のまとめが1日の目安と比べる形になる。目標のあるユーザーは、月曜のタイムラインに振り返りのカードと1日の目安の変更の知らせを受け取り、週の振り返りと目標の画面を開ける。目標の画面で目標を切り替えられ、減量・増量がきついときは1〜2週間休むかペースをゆるめられ、1日の目安の出典を開ける。

## Sub-features

- `goal-decide` 知らせから減量の標準の案で目標を決めると、決めたカードが出て、食事の記録が無ければその中で最後に食べたものをたずね、食事を送ると消えて、今日の残りと日のまとめが1日の目安と比べる形になる
- `goal-decide-maintain` 知らせから維持を選ぶと、保つ体重と1日の目安の値の行が出る
- `goal-custom-target` 目標案の代わりに、目標体重を自分で動かし、1日の目安を見て決める
- `goal-setup-missing-values` 逆算できない人が、足りない値のページで身長・今の体重・生まれた年をシートのホイールで、性別と活動量をページの中で選んで目標案に進む（ヘルスケアにあるものは聞かれない）。生まれた年のホイールは受け付ける年齢の範囲の端まで回せ、「キャンセル」で入れずに閉じる
- `goal-weekly-review` 月曜のタイムラインの振り返りのカードから週の振り返りを開く
- `goal-weekly-review-other-weeks` 週の振り返りで、前の週・次の週に移る
- `goal-missing-meal` 振り返りのカードの下の質問に、食べないことが多いか書き忘れが多いかを答え、「変える」で選び直す
- `goal-rating-guide` 条件（`AppStoreRatingGuide`）を満たした最初の週の振り返りの下に、App Store の評価のお願いのカードが1回だけ出る。変更の知らせと質問があれば、その下に出る
- `goal-screen` 左上の入口から目標の画面を開き、今のカード・推移のグラフ・週の振り返りへの入口が出る
- `goal-next` 目標を達成した・期限を迎えた・維持に切り替わったあと、タイムラインに目標の知らせが出る。知らせのボタン（`goal-notice-action`）か、日のまとめの「次の目標を選ぶ」（`day-summary-next-goal`）で、目標の設定のカードをタイムラインに広げる
- `goal-switch` 目標の画面で目標を切り替えると、目標の設定のカードを目標の画面にだけ広げる
- `goal-ease` 達成と期限の前の減量・増量で、目標の画面のカードの「きついとき」で開く画面から、1週間休む・2週間休む・ペースをゆるめるを選んで決める。選ぶと1日の目安と期限の行が替わる
- `goal-rest` 休み中は、目標の画面のカード・1日の目安・左上の入口が休みの表示になる。「休みを終える」で、その日から元の目標に戻る
- `goal-citation` 目標の画面から1日の目安の出典の画面に潜り、戻ると目標の画面に戻る

## How to get to it (user POV)

- タイムラインの目標を立てる知らせの「目標を立てる」（`goal-setup-start`。途中で閉じたあとは「続ける」）を押し、向き（`goal-setup-direction-lose` など）、期限（`goal-setup-next`）、目標案（`goal-setup-proposal-standard` など）と進み、「この目標で始める」（`goal-setup-proposal-start`）で決める。目標案のページの「目標体重を自分で決める」（`goal-setup-open-custom`）からは、`goal-setup-custom-start` で決める
- 目標が無いあいだは、日のまとめ（`day-summary-start-goal-setup`）と体重の画面（`weight-screen-start-goal-setup`）の「目標を立てる」からも、タイムラインに目標の設定を広げる
- 逆算できない人は、期限のあとに足りない値のページが出る。身長（`goal-setup-height`）などの行を押すとホイールのシートが出て、「完了」（`goal-setup-wheel-confirm`）で入る
- 月曜に開き、タイムラインの振り返りのカード（`weekly-review-card`）を押す。昼などの記録が無い日が多い人には、その下に質問が出て、「食べないことが多い」「書き忘れが多い」（`missing-meal-question-choice`）を押せる。答えたあとは「変える」（`missing-meal-question-change`）で選び直す
- 週の振り返りのカードの下の評価のお願い（`app-store-rating-guide`）の「App Store を開く」（`app-store-rating-guide-open`）を押す
- タイムラインの左上の目標（`goal-link`）を押す。日のまとめの目標の行、体重の画面の目標、1日の目安の変更の知らせの「目標」（`daily-guide-change-open-goal`）からも開く
- 目標の画面の「目標を切り替える」（`goal-switch`）を押す
- 目標の画面のカードのいちばん下の「きついとき」（`goal-ease-open`）を押して開いた画面で、選ぶもの（`goal-ease-rest-7`・`goal-ease-rest-14`・`goal-ease-slower-pace`）を押して、`goal-ease-decide` で決める
- 休み中の目標の画面のカードの「休みを終える」（`goal-rest-end`）を押し、ダイアログの「休みを終える」を押す
- 週の振り返りの上の矢印（`weekly-review-previous-week`・`weekly-review-next-week`）を押す
- 目標の画面の「1日の目安の出典 ›」（`daily-guide-citation-link`）を押す

## Driving it with verify-ios

Preconditions:

- なし（場面が、目標の無いアカウント、または先週の月曜に立てた目標を見直したアカウントを作る）

- **目標を決める。** `$S/ui-test.sh DecideGoalFromNoticeBackCalculatedUITests` の `test_知らせから減量の標準の案で目標を決めると最初の食事をたずね送ると目安と比べた残りになること`
- **維持を選ぶ。** 同じクラスの `test_知らせから維持を選ぶと保つ体重と1日の目安の値の行が出ること`
- **目標体重を自分で決める。** UI テストは無い。`$S/launch.sh "$run" signed-in goal-setup` で開き、`goal-setup-start` → `goal-setup-direction-lose` → `goal-setup-next` → `goal-setup-open-custom` を押す。「0.1 kg 減らす」で `goal-setup-custom-value` を動かし、`goal-setup-custom-start` を押す。決めたカードに、動かした目標体重が出る
- **体重の画面から目標を立てる。** UI テストは無い。同じ場面で `weight-row` → `weight-screen-start-goal-setup` を押す。タイムラインに戻り、目標の設定のカード（`goal-setup-flow`）が広がる
- **目標の知らせから次の目標を選ぶ。** UI テストは無い。`$S/launch.sh "$run" signed-in goal-achieved UI_TEST_NOW=2026-10-05T09:00` で開き、`goal-notice-action` を押す。タイムラインに目標の設定のカードが広がる
- **前の週・次の週。** UI テストは無い。`$S/launch.sh "$run" signed-in weekly-review UI_TEST_NOW=2026-10-05T09:00` で `weekly-review-card` を押し、`weekly-review-next-week` を押す。今週の途中の振り返りに替わる
- **足りない値をホイールで選ぶ。** `$S/ui-test.sh ChooseMissingValuesWithWheelsUITests`
- **週の振り返りと目標の画面。** `$S/ui-test.sh OpenWeeklyReviewAndGoalFromMondayTimelineUITests` の `test_振り返りのカードから週の振り返りを開き戻って左上から目標の画面を開くこと`
- **記録が無い日の多い食事の質問に答える・変える（`goal-missing-meal`）。** `$S/ui-test.sh AnswerMissingMealQuestionUITests`。手で見るときは `$S/launch.sh "$run" signed-in weekly-review-missing-meal UI_TEST_NOW=2026-10-05T09:00`
- **評価のお願い。** `$S/ui-test.sh ShowAppStoreRatingGuideOnMondayTimelineUITests`。シミュレーターには App Store が無いので、リンクの先は実機の TestFlight の版で確かめる
- **目標の画面へのほかの入口。** `$S/ui-test.sh OpenGoalFromDaySummaryAndWeightScreenUITests` の `test_日のまとめの目標の行から目標の画面を開き次の目標を選ぶで目標の設定を広げること` と `test_体重の画面の目標から目標の画面を開き戻ると体重の画面に戻ること`
- **目標を切り替える。** `$S/ui-test.sh SwitchGoalOnGoalScreenUITests`
- **休む・休みを終える。** `$S/ui-test.sh EaseGoalOnGoalScreenUITests`
- **ペースをゆるめる。** UI テストは無い。`$S/launch.sh "$run" signed-in weekly-review UI_TEST_NOW=2026-10-05T09:00` で `goal-link` → `goal-ease-open` → `goal-ease-slower-pace` を押す。「期限」の行の日付が延び、「このペースに変える」に替わる
- **出典を開く。** `$S/ui-test.sh OpenDailyGuideCitationFromGoalScreenUITests`。出典の文言はテストが見ていない
- **いちばん大きな文字。** `$S/ui-test.sh ReadGoalAndWeeklyReviewAtLargestTextUITests`
- **手で見るとき。** 目標を決める流れは `$S/launch.sh "$run" signed-in goal-setup`、足りない値のページは `$S/launch.sh "$run" signed-in goal-setup-missing-values`、週の振り返りと目標の画面は `$S/launch.sh "$run" signed-in weekly-review UI_TEST_NOW=2026-10-05T09:00`、評価のお願いは同じ時計で `app-store-rating`

## Gotchas

- 週の振り返りの場面は、時計を 9:00（知らせの時刻のあと）にして開く。既定の 6:30 では UI テストと同じ画面にならない
