# 目標の設定

ユーザーは目標の向き（減量など）を選び、目標の下見で何が出せるかを知り、期限を決めて目標案を受け取り、案の1つを選んで目標を決める。決めると、目標と1日の目安と推定消費カロリーが届き、前の週から使っていれば、次に取りに行ったときに週の見直し（または見送り）が届く。維持の目標は、期限なしで決める。目標があるときに決めると、前の目標が閉じる。達成したときと期限を過ぎたときは、取りに行くとその目標が変わって届く。

## Sub-features

- `goal-preview` 目標の下見が、逆算できるか、身体データを添えれば案を出せるかを答える
- `goal-proposals` 期限と身体データで、ペースごとの目標案が出る
- `goal-custom` 自分で決める目標体重が、出せるかを答える
- `goal-decide` 初めての目標を決めると、目標・1日の目安・推定消費カロリーが届く。同じ要求の ID の再送は同じ応答になる
- `goal-weekly-review` 前の週に決めた目標に、今週の月曜の週の見直しが届く
- `goal-maintain` 維持を選ぶと、期限なしで保つ体重と1日の目安が出て、決められる
- `goal-switch` 目標があるときに決めると、前の目標が閉じ、新しい目標と1日の目安が届く
- `goal-achieved` 体重の傾向が目標体重に届くと、達成の付いた目標が届く
- `goal-deadline` 期限を過ぎると、期限の確定の付いた目標が届き、次の月曜から維持の目標に移る
- `goal-rest-start` 1週間か2週間休むと、休みが付き、期限がその日数だけ延びた目標が届く
- `goal-rest-end` 休みを終えると、戻る日が今日になり、期限が休んだ日数だけの延びになる
- `goal-rest-resume` 休みの終わりの日を過ぎると、休む前の1日の目安に戻る
- `goal-ease-pace` ペースをゆるめると、目標体重が同じで、期限の延びた目標に切り替わる
- `goal-rest-review` 休みの週と、終わって1週間の週の月曜は、週の見直しが見送られる

## How to get to it (user POV)

- アプリの目標の設定で向きを選ぶ。端末は `POST /v1/goal-setup/preview` を呼ぶ
- 期限と身体データを入れる。端末は `POST /v1/goal-setup/proposals` を呼ぶ
- 目標体重を自分で入れる。端末は `POST /v1/goal-setup/custom-target-weight` を呼ぶ
- 案を選んで決める。端末は `POST /v1/goal-setup/decisions` を呼ぶ
- 維持を選ぶ。端末は `proposals` を期限なしで呼び、`decisions` を `choice.type` `maintain` で呼ぶ
- 目標の画面で目標を切り替える、達成や期限のあとに次の目標を選ぶ。端末は同じ API を身体データなしで呼ぶ
- 目標の画面の「きついとき」を押す。端末は `POST /v1/goal-setup/ease-options` を呼ぶ
- 「1週間休む」「2週間休む」を決める。端末は `POST /v1/goal-setup/rests` を呼ぶ。「休みを終える」は `POST /v1/goal-setup/rest-endings` を呼ぶ
- 「ペースをゆるめる」を決める。端末は `decisions` を `choice.type` `custom` で呼ぶ
- 次に開いたとき。端末は `GET /v1/sync/changes` で週の見直しと、達成・期限で変わった目標を取りに行く

## Driving it with verify-server

Preconditions:

- `$D sign-in "$run" goal` で作ったアカウントに、7日と1分前の体重記録を送ってある（体重記録の「手で記録する」の、セッションの名前を `goal` に、`measuredAt` を `$(date -d '-7 days -1 minute' +%s)000` にする）
- `asof=$(date -u -d '-7 days' +%FT%TZ)`、`body='{"sex":"female","heightCentimeters":160,"ageYears":35,"activity":{"type":"level","level":"standing"}}'`、`P() { $D call "$run" goal POST /v1/goal-setup/$1 --as-of "$asof" --json "$2"; }`

- **下見。** `P preview '{"timeZone":"Asia/Tokyo","direction":"lose"}'` を送る。`{"canBackCalculate":false}`（食べた量の記録が無い）
- **身体データを添えた下見。** `P preview "{\"timeZone\":\"Asia/Tokyo\",\"direction\":\"lose\",\"bodyData\":$body}"` を送る。`canOfferLoseProposals` が `true`
- **目標案。** `props=$(P proposals "{\"timeZone\":\"Asia/Tokyo\",\"plan\":{\"direction\":\"lose\",\"deadlineOn\":\"$(date -d '-7 days +90 days' +%F)\"},\"bodyData\":$body}")` を送る。`direction` が `lose` で、`proposals` の `standard` が `offered`（ほかのペースは身体データしだいで出せないことがある。上の身体データでは3つとも `offered`）
- **自分で決める目標体重。** `P custom-target-weight "{\"timeZone\":\"Asia/Tokyo\",\"direction\":\"lose\",\"deadlineOn\":\"$(date -d '-7 days +90 days' +%F)\",\"targetWeightKg\":58,\"bodyData\":$body}"` を送る。`status` が `accepted` で、`dailyGuide` と `difficulty` が返る
- **決める。** 標準の案から要求を作る: `req=$(jq -c --argjson body "$body" --arg rid "$($D uuid)" '(.proposals[]|select(.pace=="standard")) as $s | {timeZone:"Asia/Tokyo",requestId:$rid,startedOn,choice:{type:"proposal",direction:"lose",deadlineOn,pace:"standard"},shown:{targetWeightKg:$s.targetWeightKg,dailyGuide:$s.dailyGuide},rejectedCustomTargetWeightCount:0,bodyData:$body}' <<< "$props")`。`P decisions "$req"` を送る。`status` が `decided`、`changes` の種類が `goal`・`daily_guide`・`expenditure_estimate` の順
- **再送。** `P decisions "$req"` をもう一度送る。初めと同じ応答
- **届いたかを読む。** `$D pull "$run" goal | jq -c '.[] | {kind} + (if .kind=="weekly_review" then {effectiveOn:.record.effectiveOn, deferral:.record.deferral} else {} end)'` を読む。`goal`・`daily_guide`・`expenditure_estimate` があり、`weekly_review` の `effectiveOn` が今週の月曜で、使い始めて1週に満たないので `deferral.reason` が `within_first_week`、`deferral.goalId` が決めた目標
- **維持に切り替える。** 「決める。」のあと、`m=$($D call "$run" goal POST /v1/goal-setup/proposals --json '{"timeZone":"Asia/Tokyo","plan":{"direction":"maintain"}}')` を送る。`maintenance` に保つ体重と1日の目安がある。`sw=$(jq -c --arg rid "$($D uuid)" '{timeZone:"Asia/Tokyo",requestId:$rid,startedOn,choice:{type:"maintain"},shown:.maintenance,rejectedCustomTargetWeightCount:0}' <<< "$m")` を `$D call "$run" goal POST /v1/goal-setup/decisions --json "$sw"` で送ると `decided` で、`changes` は前の目標（`closure.endReason` が `switched`）、`direction` が `maintain` の目標、`daily_guide` の順
- **きついときに選べるもの。** 「決める。」のあと、`E() { $D call "$run" goal POST /v1/goal-setup/$1 --json "$2"; }` として `opts=$(E ease-options '{"timeZone":"Asia/Tokyo"}')` を送る。`currentGoal` が決めた目標の値で、`rests` に7日と14日があり、`deadlineOn` がその日数だけ先で、`slowerPace` の `targetWeightKg` が今と同じ
- **1週間休む。** `rs=$(jq -c --arg rid "$($D uuid)" '(.rests[]|select(.days==7)) as $r | {timeZone:"Asia/Tokyo",requestId:$rid,startedOn,days:7,shown:($r|{deadlineOn,dailyGuide})}' <<< "$opts")` を `E rests "$rs"` で送る。`status` が `decided` で、`changes` は `goal` 1つ。`record.rests[0]` の `resumesOn` が7日後、`weightChange.deadlineOn` が7日延びる。もう一度送ると同じ応答。`E ease-options '{"timeZone":"Asia/Tokyo"}'` は、`currentGoal` が無く `rests` が空になる
- **休みを終える。** `E rest-endings "{\"timeZone\":\"Asia/Tokyo\",\"restId\":\"<休みの id>\"}"` を送る。`resumesOn` が今日、`deadlineOn` が元の期限になる（始めた日に終えたので0日の休み）。`$D pull "$run" goal` の最後の `goal` も同じ
- **休みの週の見直しの見送り。** 「きついときに選べるもの。」と「1週間休む。」を、体重記録を28日前に、目標を決める日を21日前にした別のアカウントで、`ease-options` と `rests` に `--as-of "$(date -u -d '-14 days' +%FT%TZ)"` を付けて送る。取りに行くと、休みの日が前の14日に入る月曜の `weekly_review` の `deferral.reason` が `goal_rest`。今日はもう休みが終わっているので、`ease-options` に `rests` がまた並ぶ
- **ペースをゆるめる。** 休み中でない減量の目標で、`sl=$(jq -c --arg rid "$($D uuid)" '.slowerPace as $s | {timeZone:"Asia/Tokyo",requestId:$rid,startedOn,choice:{type:"custom",direction:"lose",deadlineOn:$s.deadlineOn,targetWeightKg:$s.targetWeightKg},shown:($s|{targetWeightKg,dailyGuide}),rejectedCustomTargetWeightCount:0}' <<< "$opts")` を `E decisions "$sl"` で送る。`decided` で、前の目標が `switched` で閉じ、新しい目標の目標体重が同じで期限が延び、`daily_guide` の `energyKcal` が増える
- **達成。** 減量の目標を決めた別のアカウントに、今の時刻の 40 kg の体重記録を送る（傾向を標準の案の目標体重より下げるための値）。取りに行くと、最後の `goal` に `achievement` がある
- **期限を過ぎる。** `$D scenario "$run" deadline goal-deadline-passed` のあと `$D pull "$run" deadline | jq -c '.[] | select(.kind=="goal") | .record'` を読む。減量の目標に `deadlineConfirmation` と、`endReason` が `moved_to_maintenance` の `closure` があり、`direction` が `maintain` の目標が続く

## Gotchas

- `--as-of` を付けないと、今の時刻で決まり、開始の日が今週に入って週の見直しが届かない
- 身体データは計算に使ったら捨てられ、取りに行っても届かない。届かないことを失敗と読まない
- `shown` は、目標案で見せた値をそのまま送る。値を変えると、状態コード `200` のまま `status` が `recalculated` になり、目標は決まらない。決まったかは `status` が `decided` かで見る
