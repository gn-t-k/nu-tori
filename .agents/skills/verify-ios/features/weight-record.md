# 体重記録

ユーザーは入力欄の体重か、知らせの時刻を過ぎたタイムラインの体重の知らせから体重を記録し、記録はすぐタイムラインに出る。体重の行（と、目標の画面・週の振り返りの「体重の記録 ›」）から体重の画面に潜って値を直せる。電波が無くても記録は出て、送り終えるまで行が薄くなる。サーバーが受け付けなかった記録には1行が出る。ヘルスケアの体重は取り込まれてタイムラインに並び、直していなければ、ヘルスケアで消すとタイムラインからも消える。

## Sub-features

- `weight-record-composer` 入力欄の体重のシートで記録すると、タイムラインに出る
- `weight-record-initial-value` シートは、前回の体重か、ヘルスケアの最新の体重から始まる。どちらも無ければキーボードが出て、打って記録できる
- `weight-record-notice` 知らせの時刻を過ぎて今日の記録が無いと、タイムラインに体重の知らせが出て、その中で記録できる
- `weight-correct` 体重の画面で直すと、タイムラインの値が変わる
- `weight-history` 体重の画面の「すべての記録」（`weight-history-link`）で、使い始めた日までの記録が並ぶ
- `weight-trend-chart` 体重の画面に、体重の傾向のグラフと最近の記録が出る
- `weight-screen-entries` 目標の画面の体重の傾向のカードと、週の振り返りの「体重」の節の「体重の記録 ›」から体重の画面を開く
- `weight-offline` 電波が無くても記録した体重がタイムラインに薄く出て、送信待ちと読み上げる
- `weight-rejected` サーバーが受け付けなかった記録について1行出る
- `weight-health-unavailable` ヘルスケアの書き込みを断っても、ヘルスケアが返事をしなくても、体重を記録できる
- `weight-health-import` ヘルスケアの体重が、取り込み元の名前つきでタイムラインに出る
- `weight-health-source-deleted` ヘルスケアで取り込み元の体重を消すと、直していない記録がタイムラインからも消える

## How to get to it (user POV)

- タイムラインの下の入力欄の「体重を記録」（`composer-weight`）を押し、シートのステッパー（「0.1 kg 減らす」など）で値を合わせて、シートの右上の「記録」を押す
- 知らせの時刻（いつもの時刻が無ければ 8:00）を過ぎた朝に開き、タイムラインの体重の知らせ（`weight-notice`）の「記録」（`weight-notice-record`）を押す
- タイムラインの体重の行（`weight-row`）を押して体重の画面に潜り、「直す」で値を打って「完了」を押す
- 目標の画面の体重の傾向のカードの「体重の記録 ›」（`goal-weight-record-link`。今日の体重の画面）か、週の振り返りの「体重」の節の「体重の記録 ›」（`weekly-review-weight-record-link`。その週の日曜、今週は今日の体重の画面）を押す
- ヘルスケアで体重を量る、消す。アプリを開くと取り込まれる

## Driving it with verify-ios

Preconditions:

- なし（アカウント `signed-in` と、行ごとの API の場面が、サインイン済みの状態と記録を作る）

- **入力欄から記録する。** `$S/ui-test.sh RecordWeightFromComposerUITests`
- **シートの始めの値。** `$S/ui-test.sh RecordFirstWeightUITests HealthWeightInitialValueUITests`
- **シートの高さ。** `$S/ui-test.sh WeightEntrySheetHeightWithPreviousWeightUITests WeightEntrySheetHeightAfterChangingValueUITests WeightEntrySheetHeightAfterExpandingUITests`
- **いちばん大きな文字。** `$S/ui-test.sh RecordWeightAtLargestTextUITests WeightEntrySheetHeightAtLargestTextUITests`
- **知らせから記録する。** `$S/ui-test.sh WeightNoticeAfterNoticeTimeUITests`。記録がタイムラインに出るかはテストが見ないので、回のフォルダの `evidence/attachments/` の画面「知らせの中で記録した」で見る
- **体重の行が並ぶ・行から潜る。** `$S/ui-test.sh TimelineWeightRecordsUITests OpenWeightAboveMealPhotoUITests`
- **直す。** `$S/ui-test.sh CorrectWeightFromWeightScreenUITests`
- **すべての記録。** `$S/ui-test.sh DaySummaryFromTodayIntakeUITests` の `test_日のまとめの体重の行から体重の画面とすべての記録へ潜れること`
- **目標の画面と週の振り返りから開く。** `$S/ui-test.sh OpenGoalFromDaySummaryAndWeightScreenUITests` の `test_目標の画面の体重の記録から体重の画面を開き戻ると目標の画面に戻ること`。`$S/ui-test.sh OpenWeeklyReviewAndGoalFromMondayTimelineUITests` の `test_週の振り返りの体重の記録からその週の日曜の体重の画面を開くこと`
- **電波が無いとき。** `$S/ui-test.sh RecordWeightOfflineUITests`。行が薄いことはテストが見ないので、回のフォルダの `evidence/attachments/` の画面で見る
- **受け付けなかったとき。** `$S/ui-test.sh RejectedWeightRecordUITests CorrectWeightFromWeightScreenRejectedUITests`
- **ヘルスケアが使えないとき。** `$S/ui-test.sh RecordWeightWhenHealthDeniedUITests RecordWeightWhileHealthUnresponsiveUITests`
- **ヘルスケアの取り込み。** `$S/ui-test.sh ImportedHealthWeightAfterPullUITests`。体重と取り込み元の名前が同じ行に出るかはテストが見ないので、回のフォルダの `evidence/attachments/` の画面「初回の取得のあとに取り込んだ体重」で見る
- **体重の傾向のグラフ。** UI テストは無い。`$S/launch.sh "$run" signed-in day-ring` で開き、`weight-row` を押す。体重の画面にグラフと最近の記録が出る
- **手で見るとき。** `$S/launch.sh "$run" signed-in previous-day` で開き、`composer-weight` を押す

## Gotchas

- タイムラインの体重の知らせ（知らせの時刻を過ぎた場面）にもステッパーと「記録」があるので、手で押すときは `snapshot_ui` の並びでシートの中のものを選ぶ。`snapshot_ui` には、シートの入れ物の `weight-entry-sheet` は出ない
- 本物のヘルスケアへの書き込みと読み取りは差し替えていて、ヘルスケアで消した体重も届かない。ヘルスケアに触れた PR は `docs/agents/ios-release.md` のとおり実機で確かめる。`RecordWeightToHealthOnDeviceUITests` は本物のヘルスケアを使う実機のためのテストなので、`ui-test.sh` では回さない
