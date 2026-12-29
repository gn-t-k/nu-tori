# 体重記録

ユーザーが手で記録した体重と、ヘルスケアから取り込んだ体重がサーバーに届き、取りに行くとほかの端末にも届く。体重記録が変わると、体重の傾向が出し直される。3日記録すると、いつもの体重の時刻が届き、端末はそれを記録忘れの知らせと通知の時刻に使う。直した記録は版が上がり、取り込み元で消した記録は消える。

## Sub-features

- `weight-create` 手で記録した体重記録が届く
- `weight-import` ヘルスケアから取り込んだ体重記録（入力元と体脂肪率つき）が届く
- `weight-update` 体重記録を直すと、版が上がって届く
- `weight-source-deleted` 取り込み元で消した体重記録が消える
- `weight-notice` 体重の記録忘れの知らせと、記録して応えたことが届く
- `weight-trend` 体重記録が変わると、体重の傾向が届く
- `usual-weighing-time` 体重を3日記録すると、いつもの体重の時刻が届く

## How to get to it (user POV)

- アプリで体重を入力して記録する。端末は `POST /v1/sync/writes` で `create_weight_record` を送る
- ヘルスケアの体重が取り込まれる。端末は `create_weight_record` を `imported` つきで送る
- アプリで体重記録を直す。端末は `update_weight_record` を送る
- ヘルスケアで、取り込んだ体重を消す。端末は `source_deleted_weight_record` を送る
- 知らせの時刻を過ぎて今日の記録が無いとき。端末は `create_notice` を送り、体重を記録すると `respond_notice` を送る
- どの端末でも、開くと `GET /v1/sync/changes` で取りに行く
- 体重を3日記録する。取りに行く変更で `usual_weighing_time` を受け取る

## Driving it with verify-server

Preconditions:

- `$D sign-in "$run" weight` で作ったアカウント

- **手で記録する。** `w=$($D uuid)` として、`$D push "$run" weight "[{\"type\":\"create_weight_record\",\"weightRecord\":{\"id\":\"$w\",\"weightKg\":60.5,\"measuredAt\":$(date +%s)000,\"timeZone\":\"Asia/Tokyo\"}}]"` を送る。`applied`
- **届いたかを読む。** `$D pull "$run" weight | jq -c '.[] | select(.kind=="weight_record" or .kind=="weight_trend") | {kind, record}'` を読む。`weight_record` の `id` が `$w`、`weightKg` が `60.5`、`version` が `1`。`weight_trend` の `days` に今日の日付（記録の `timeZone` の Asia/Tokyo での日付。UTC の `date` とは日がずれることがある）と `trendKg` がある
- **直す。** `$D push "$run" weight "[{\"type\":\"update_weight_record\",\"weightRecord\":{\"id\":\"$w\",\"weightKg\":60.0,\"measuredAt\":$(date +%s)000,\"timeZone\":\"Asia/Tokyo\",\"version\":2}}]"` を送る。`applied` で、取りに行くと `$w` の最後の `weight_record` が `weightKg` `60`、`version` `2`。体重の傾向の `trendKg` も `60` に出し直される
- **取り込む。** `i=$($D uuid)` として、`$D push "$run" weight "[{\"type\":\"create_weight_record\",\"weightRecord\":{\"id\":\"$i\",\"weightKg\":61.0,\"measuredAt\":$(date +%s)000,\"timeZone\":\"Asia/Tokyo\",\"imported\":{\"sourceAppName\":\"ヘルスケア\",\"sourceBundleId\":\"com.apple.Health\",\"healthkitSampleUuid\":\"$($D uuid)\",\"bodyFat\":{\"percentage\":25.0,\"healthkitSampleUuid\":\"$($D uuid)\"}}}}]"` を送る。`applied` で、取りに行くと `$i` の `weight_record` があり、`imported.bodyFat.percentage` が `25`
- **出どころが長い体重を取り込む。** `long=$(printf 'a%.0s' $(seq 300))`、`j=$($D uuid)` として、上の「取り込む」の `id` を `$j` に、`sourceAppName` と `sourceBundleId` を `$long` にして送る。`applied` で、取りに行くと `$j` の `imported.sourceAppName` と `imported.sourceBundleId` が 255 字に切られている
- **取り込み元で消す。** `$D push "$run" weight "[{\"type\":\"source_deleted_weight_record\",\"weightRecordId\":\"$i\"}]"` を送る。`applied` で、取りに行くと `$i` の変更が `weight_record_deletion`（`record` は空）になり、`weight_record` としては出ない
- **記録忘れの知らせ。** `n=$($D uuid); now=$(date +%s)000` として、`$D push "$run" weight "[{\"type\":\"create_notice\",\"notice\":{\"id\":\"$n\",\"noticeType\":\"missed_weight_record\",\"issuedAt\":$now,\"timeZone\":\"Asia/Tokyo\",\"targetOn\":\"$(TZ=Asia/Tokyo date +%F)\"}}]"` を送り、続けて `$D push "$run" weight "[{\"type\":\"respond_notice\",\"noticeId\":\"$n\",\"response\":{\"respondedAt\":$now,\"timeZone\":\"Asia/Tokyo\"}}]"` を送る。どちらも `applied` で、取りに行くと `$n` の最後の `notice` に `response` がある
- **いつもの体重の時刻。** `$D sign-in "$run" weighing` の新しいアカウントで、次を定めてから `$D push "$run" weighing "[$(rec $(at 3 07:00)),$(rec $(at 2 07:10))]"` を送る。`applied` で、`$D pull "$run" weighing | jq -c '.[] | select(.kind=="usual_weighing_time") | .record'` は何も出ない。続けて `$D push "$run" weighing "[$(rec $(at 1 08:00))]"` を送ると、同じ読み方で `{"minuteOfDay":430}`（中央値の 7:10）が出る

  ```bash
  at() { echo "$(TZ=Asia/Tokyo date -d "$1 days ago $2" +%s)000"; }
  rec() { echo "{\"type\":\"create_weight_record\",\"weightRecord\":{\"id\":\"$($D uuid)\",\"weightKg\":60.5,\"measuredAt\":$1,\"timeZone\":\"Asia/Tokyo\"}}"; }
  ```

## Gotchas

- `update_weight_record` の `version` は、届いた `version` に 1 を足して送る。2 より小さいと `rejected`（`version_too_low`）になる
- 値か時刻を変えて直した記録を `source_deleted_weight_record` で消そうとすると、記録は残り、`kept_corrected` が返る。消える手順は、直していない取り込んだ記録で回す
- 体重の傾向は、日ごとにいちばん早い記録を代表にして出す。直す手順は、取り込む前（その日の記録が `$w` だけのとき）に回さないと、`trendKg` が直した値にならない
