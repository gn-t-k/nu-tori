# タイムラインと今日の残り

アプリを開くと、今日が一番下に見えるタイムラインが出る。入力欄の上の今日の残りを押すと「食べた量」のシートが開き、今日、2週間のまとめ、過去の日が上から並ぶ。日を選ぶとその日のまとめへ潜り、タイムラインのその日へ移れる。目標を決める前で食事の記録がまだ無い人には、食べたものを送るカードが出る。

## Sub-features

- `timeline-open` 開くと今日の区切りが一番下に見える。日付が変わってから開き直しても同じ。初回の取得のあいだは「記録を読み込んでいます…」が出る
- `timeline-older-days` 上端まで遡ると前の日が足され、見ていた所は動かない。今日より前を見ているあいだは、上に日付（`shown-day`）が出る
- `timeline-return-to-end` 食事や文章を送ると、遡っていても一番下に戻る
- `timeline-keyboard` 送ったあとも続けて書ける。タイムラインを動かすか、押せない所を押すとキーボードが下がる
- `eaten-sheet` 今日の残りを押すと「食べた量」のシートが開き、どの画面からも「完了」で閉じる
- `eaten-sheet-today` シートのいちばん上に、今日の残りと、たんぱく質・脂質・炭水化物ごとの「あと ○ g」と棒が出る（目標が無いあいだは食べた量だけ）。入力欄に料理を載せていると、それを足したあとの量になる。押すと今日のまとめへ潜る
- `eaten-sheet-days` 2週間のまとめの下に、過去の日の食べた量と体重が、月ごとに新しい順で並ぶ。押すとその日のまとめへ潜る
- `two-week-average` 昨日までの14日のうち食事を全部書けた日が4日以上あると、その日のカロリー・たんぱく質・脂質・炭水化物・食物繊維の平均と、カロリーの目安との比べが出る。4日に足りないあいだは、今何日たまったかが出る
- `two-week-micronutrients` 「ミネラル・ビタミン」の先に、同じ日の平均が大人の基準と並び、行を開くと多くとれた料理が出る。野菜と果物の量、魚介を食べた日の数も出る。値の分からない材料が多い栄養は「不明」になる
- `today-intake-preview` いつもの料理を載せると、送ったあとの残りか「目安どおり」か「超過」が出る
- `today-intake-within-guide` 食べた量が目安の前後10%に入ると、残りの代わりに「目安どおり」と食べた量が出る。それより多いと「超過」と超えた量になる
- `today-intake-summary` ふだんの今日の残りは1行で、kcal と、目標があると P・F・C の短い棒が出る。幅に収まらないとき（文字が大きいなど）は短い棒を省く
- `today-intake-macros` 入力欄に料理を載せているあいだは、今日の残りも開き、目標があると P・F・C ごとの「あと ○ g」と、目安を右端にした棒が出る。P は届くと「届いた ○ g」、F と C は目安より多いと「○ g」で、カロリーが「超過」の日だけ「超過 ○ g」になる。載せた料理で増える分は斜線になる。アクセシビリティの大きな文字では、g を出さず棒だけにする
- `today-intake-today-label` 「今日」の文字は、タイムラインで過去の日を見ているあいだだけ出る
- `today-intake-unknown` P・F・C の分からない kcal がある日は、シートの今日に、分からない分の kcal が出て、過去の日の棒でその分が灰色になる。P・F・C の分からない料理を載せると、今日の残りにも「不明 ○ kcal」が出る
- `today-intake-without-goal` 目標が無いあいだは、今日の残りにもシートにも棒が無く、食べた kcal が出る。P・F・C の g は、シートと、料理を載せているあいだの今日の残りに出る
- `day-summary-open` 日のまとめで前の日・次の日へ動き、「タイムラインでこの日を見る」でその日へ移る
- `day-nutrient-breakdown` 日のまとめの「栄養の内訳」の先に、その日の栄養の量が出る（大人の基準とは比べない）
- `day-summary-links` 日のまとめから、体重の画面へ潜る。目標がある日は目標・週の振り返りの画面へも潜り、目標が無いあいだは「目標を立てる」で目標の設定を開く
- `first-meal-card` 目標を決める前で食事の記録が無いあいだ、「食べたものを送る」のカードが出る。目標を決めたあとは、決めたカードの中でたずねる（[目標と週の振り返り](./goal.md)）
- `unanswered-notice-lines` 目標を立てる知らせか体重の知らせに答えていないまま、カードが上へ流れて見えないあいだ、タイムラインの上に「目標を立てる」「今日の体重がまだです」の行が出る。押すと、目標の設定が開くか、体重の知らせへ動く

## How to get to it (user POV)

- 入力欄の上の今日の残り（`today-intake`）を押す
- シートの今日（`eaten-today`）、「ミネラル・ビタミン」（`two-week-micronutrients`）、過去の日の行（`day-row-<YYYY-MM-DD>`）を押す
- 日のまとめ（`day-summary`）の「前の日」「次の日」、「栄養の内訳」（`day-summary-nutrients`）、体重（`day-summary-weight`）、目標（`day-summary-goal`）、週の振り返り（`day-summary-weekly-review`）、目標が無いあいだの「目標を立てる」（`day-summary-start-goal-setup`）、「タイムラインでこの日を見る」を押す
- 「食べたものを送る」のカード（`first-meal`）の「写真で送る」（`first-meal-photo`）か「文章で書く」（`first-meal-write`）を押す
- タイムラインの上の「目標を立てる」（`unanswered-goal-setup-line`）か「今日の体重がまだです」（`unanswered-notice-line`）を押す

## Driving it with verify-ios

Preconditions:

- なし（場面が、サインイン済みのアカウントと記録を作る）

- **開く。** `$S/ui-test.sh SignedInUITests SignedInFetchingUITests OpenTimelineWithUnevenDaysUITests ReopenTimelineAfterDayChangeUITests`
- **遡る。** `$S/ui-test.sh ListOlderDaysAfterScrollingToStartUITests`
- **一番下に戻る。** `$S/ui-test.sh ReturnToTimelineEndWhenScrolledBackUITests FollowTimelineEndAfterPickedPhotosInRowUITests SettleAtTimelineEndAfterReleasingNearEndUITests KeepKeyboardWhenReturningToTimelineEndUITests`
- **キーボードを下げる。** `$S/ui-test.sh DismissKeyboardFromTimelineUITests`
- **食べた量のシートと過去の日。** `$S/ui-test.sh ChooseDayFromEatenSheetUITests`
- **2週間のまとめ、ミネラル・ビタミン、日の栄養の内訳。** `$S/ui-test.sh ShowTwoWeekSummaryUITests`
- **送ったあとの残りと、目安どおりになった日。** `$S/ui-test.sh PreviewUsualDishesAgainstGuideUITests`
- **P・F・C の分からない分。** `$S/ui-test.sh ShowUnknownMacrosInTodayIntakeUITests`
- **目標が無いとき。** `$S/ui-test.sh ShowTodayIntakeWithoutGoalUITests`
- **日のまとめと、体重の画面・すべての記録。** `$S/ui-test.sh DaySummaryFromTodayIntakeUITests`。目標へは [目標と週の振り返り](./goal.md) の「目標の画面へのほかの入口」
- **日のまとめから週の振り返りを開く。** UI テストは無い。`$S/launch.sh "$run" signed-in goal-achieved UI_TEST_NOW=2026-10-05T09:00` で開き、`today-intake`、`eaten-today` の順に押して今日のまとめを開き、`day-summary-weekly-review` を押す。「週の振り返り」の画面が出る
- **食べたものを送るカード。** `$S/ui-test.sh DecideGoalFromNoticeBackCalculatedUITests` の `test_知らせから減量の標準の案で目標を決めると最初の食事をたずね送ると目安と比べた残りになること`
- **いちばん大きな文字。** `$S/ui-test.sh ShowTodayIntakeAtLargestTextUITests`
- **日のまとめから目標を立てる。** UI テストは無い。`$S/launch.sh "$run" signed-in goal-setup` で開き、`today-intake`、`eaten-today` の順に押して今日のまとめを開き、`day-summary-start-goal-setup` を押す。まとめが閉じ、タイムラインに目標の設定のカード（`goal-setup-flow`）が広がる
- **上に出る「目標を立てる」「今日の体重がまだです」の行。** UI テストは無く、カードを上へ流した形で始まる場面も無い
- **手で見るとき。** `$S/launch.sh "$run" signed-in day-ring` で開くと、21日前からの記録がある
