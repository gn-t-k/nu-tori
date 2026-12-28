# タイムラインと今日の残り

アプリを開くと、今日が一番下に見えるタイムラインが出る。入力欄の上の今日の残りを押すと過去の日の一覧が開き、もう一度押すと今日のまとめが開く。日を選ぶとその日のまとめが開き、タイムラインのその日へ移れる。食事の記録がまだ無い人には、食べたものを送るカードが出る。

## Sub-features

- `timeline-open` 開くと今日の区切りが一番下に見える。日付が変わってから開き直しても同じ。初回の取得のあいだは「記録を読み込んでいます…」が出る
- `timeline-older-days` 上端まで遡ると前の日が足され、見ていた所は動かない。今日より前を見ているあいだは、上に日付（`shown-day`）が出る
- `timeline-return-to-end` 食事や文章を送ると、遡っていても一番下に戻る
- `timeline-keyboard` 送ったあとも続けて書ける。タイムラインを動かすか、押せない所を押すとキーボードが下がる
- `today-intake-day-list` 今日の残りを押すと、過去の日の食べた量と体重が並ぶ。外を押すか、書く欄に移ると閉じる
- `today-intake-preview` いつもの料理を載せると、送ったあとの残りか超過が出る
- `today-intake-without-goal` 目標が無いあいだは、今日の残りにも過去の日の一覧にも棒が無く、食べた kcal と P・F・C の g が出る
- `day-summary-open` 日のまとめで前の日・次の日へ動き、「タイムラインでこの日を見る」でその日へ移る
- `day-summary-links` 日のまとめから、体重・目標・週の振り返りの画面へ潜る
- `first-meal-card` 食事の記録が無いあいだ、「食べたものを送る」のカードが出る

## How to get to it (user POV)

- 入力欄の上の今日の残り（`today-intake`）を押す。過去の日が無ければ、一覧を挟まずに今日のまとめが開く
- 過去の日の一覧の行（`day-row-<YYYY-MM-DD>`）を押す
- 日のまとめ（`day-summary`）の「前の日」「次の日」、体重（`day-summary-weight`）、目標（`day-summary-goal`）、週の振り返り（`day-summary-weekly-review`）、「タイムラインでこの日を見る」を押す
- 「食べたものを送る」のカード（`first-meal`）の「写真で送る」（`first-meal-photo`）か「文章で書く」（`first-meal-write`）を押す

## Driving it with verify-ios

Preconditions:

- なし（場面が、サインイン済みのアカウントと記録を作る）

- **開く。** `$S/ui-test.sh SignedInUITests SignedInFetchingUITests OpenTimelineWithUnevenDaysUITests ReopenTimelineAfterDayChangeUITests`
- **遡る。** `$S/ui-test.sh ListOlderDaysAfterScrollingToStartUITests`
- **一番下に戻る。** `$S/ui-test.sh ReturnToTimelineEndWhenScrolledBackUITests FollowTimelineEndAfterPickedPhotosInRowUITests SettleAtTimelineEndAfterReleasingNearEndUITests KeepKeyboardWhenReturningToTimelineEndUITests`
- **キーボードを下げる。** `$S/ui-test.sh DismissKeyboardFromTimelineUITests`
- **過去の日の一覧。** `$S/ui-test.sh ChooseDayFromDayListUITests`
- **送ったあとの残り。** `$S/ui-test.sh PreviewUsualDishesAgainstGuideUITests`
- **目標が無いとき。** `$S/ui-test.sh ShowTodayIntakeWithoutGoalUITests`
- **日のまとめと、体重の画面・すべての記録。** `$S/ui-test.sh DaySummaryFromTodayIntakeUITests`。目標へは [目標と週の振り返り](./goal.md) の「目標の画面へのほかの入口」
- **日のまとめから週の振り返りを開く。** UI テストは無い。`$S/launch.sh "$run" signed-in goal-achieved UI_TEST_NOW=2026-10-05T09:00` で開き、`today-intake` を2回押して今日のまとめを開き（1回目は過去の日の一覧が開く）、`day-summary-weekly-review` を押す。「週の振り返り」の画面が出る
- **食べたものを送るカード。** `$S/ui-test.sh DecideGoalFromNoticeBackCalculatedUITests` の `test_知らせから減量の標準の案で目標を決めると最初の食事をたずね送ると目安と比べた残りになること`
- **いちばん大きな文字。** `$S/ui-test.sh ShowTodayIntakeAtLargestTextUITests`
- **手で見るとき。** `$S/launch.sh "$run" signed-in day-ring` で開くと、21日前からの記録がある
