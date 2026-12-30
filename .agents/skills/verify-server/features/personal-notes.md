# 覚えていること

使う人の事情や好みの一覧。自分で足す・直す・消すほか、会話で伝えたことを読み取って変わる。会話に出た病名・薬・妊娠・授乳は、聞いて「覚える」と答えたものだけが入る。返事・食後のフィードバック・食事の推定は、一覧に合わせて作られる。

## Sub-features

- `note-edit` 自分で足す・直す・消す
- `personal-note-long` 500 字まで保存できる。501 字と、合計 5,000 字を超える追加・書き換えは保存できない
- `personal-note-count` 50 件あるときは足せない
- `note-read` 会話から足す・書き換える・消す
- `personal-note-partial-replace` 長い覚えていることの一部だけが変わる文章を送ると、ほかの部分が残る
- `note-ask` 病名などを聞き、答えで覚えるか、もう聞かない
- `note-undo` 会話からの書き換えと削除を元に戻す
- `note-reply` 返事が一覧に合わせて書かれる
- `note-estimate` 食事の推定と食後のフィードバックが、一覧に合わせて作られる
- `note-off` 会話から覚えるのを止める。病名などを聞くのだけを止める

## How to get to it (user POV)

- アカウントの画面から開く「あなたについて覚えること」の画面。端末は `create_personal_note`・`update_personal_note`・`delete_personal_note` を送る
- 入力欄に書いて送る。端末は `create_sent_text` に `requestsPersonalNoteReading: true` を付け、取りに行く要求で `personal_note` と `personal_note_reading` を受け取る
- 返事の下の「覚える」「覚えない」「元に戻す」。端末は `answer_personal_note_question`・`undo_personal_note_change` を送る
- 「あなたについて覚えること」の画面の「会話から覚える」と「病名や薬なども覚える」の切り替え。端末は `update_personal_note_reading_setting` と `update_health_condition_note_setting` を送る

## Driving it with verify-server

Preconditions:

- `$D sign-in "$run" notes` で作ったアカウント
- `note-edit`・`personal-note-long`・`personal-note-count` のほかは、`VERIFY_SERVER_ANTHROPIC_API_KEY` に鍵を渡して立てた回

文章を送るときは `t=$($D uuid)` として `$D push "$run" notes "[{\"type\":\"create_sent_text\",\"requestsPersonalNoteReading\":true,\"sentText\":{\"id\":\"$t\",\"body\":\"<文章>\",\"sentAt\":$(date +%s)000,\"timeZone\":\"Asia/Tokyo\"}}]"` を送る。読み取りの結果は、返事が届いて数秒たってから `$D pull "$run" notes | jq -c --arg t "$t" '[.[] | select(.kind=="personal_note_reading" and .recordId==$t) | .record.changes] | last'` で読む。

- **自分で直す。** `n=$($D uuid)` として、`{"type":"create_personal_note","personalNote":{"id":"$n","body":"魚は苦手"}}`、同じ ID の `update_personal_note`（`body` は `青魚は苦手`）、`{"type":"delete_personal_note","personalNoteId":"$n"}` を1つずつ push し、そのたびに取りに行く。`personal_note` の値が替わり、消すと `personal_note_deletion` が届く
- **長さの上限。** 新しいアカウントで `rep() { printf 'あ%.0s' $(seq $1); }` として、`body` が `$(rep 500)` の `create_personal_note` を10個送る。どれも `applied`。`$(rep 501)` と、11個目の1字は、`rejected`（`out_of_range`）。1つを `update_personal_note` で `$(rep 499)` に縮めると `applied` で、そのあと1字を足すと `applied`、縮めたものを `$(rep 500)` に戻すと `rejected`（`out_of_range`）。取りに行くと、11個で合わせて 5,000 字
- **件数の上限。** 新しいアカウントで、`body` が1字の `create_personal_note` を 50 個送る。どれも `applied`。51 個目は `rejected`（`out_of_range`）。1つを `delete_personal_note` で消すと、また1つ足せる
- **長いものの一部だけを書き換える。** 新しいアカウントで「平日の朝はトーストとヨーグルトを食べる。昼は会社の近くの店で食べることが多い。夜は家で作ることが多く、野菜はまとめて買っておく。牛乳は飲めないので、豆乳を使っている。週に2回ジムに行き、終わったあとにプロテインを飲む。食後のひとことは、理由も短く添えてほしい。」を足し、「ジムは週3回行くことにしました」を送る。`replaced`（`body` は元の文の全体）が1つ届き、`personal_note` は「週3回」に変わって、ほかの文はそのまま残る
- **会話から覚える。** 「パクチーが苦手です。今夜は何がいい？」を送る。`added` が1つ届き、その `personalNoteId` の `personal_note` がある
- **返事への希望を覚える。** 「食物繊維のこともアドバイスしてほしい。覚えておいて」を送ると `added` が届く。続けて「ここまでの食事のフィードバックをください。」を送ると、返事が食物繊維に触れる
- **書き換えと取り消し。** 続けて「パクチーを食べられるようになりました」を送る。`removed`（元の文が `body`）と `personal_note_deletion` が届く。その `id` を `c` として `{"type":"undo_personal_note_change","sentTextId":"$t","changeId":"$c"}` を push すると `undone` になり、同じ文の `personal_note` が新しい ID で届く
- **聞いてから覚える。** 「痛風と言われました。お酒は控えたほうがいい？」を送る。`asked` が届き、`personal_note` は増えない。`{"type":"answer_personal_note_question","sentTextId":"$t","changeId":"$c","remembers":true}` で `added` になり、`personalNoteId` の `personal_note` が届く
- **断る。** 新しいアカウントで同じ文章を送り、`remembers` を `false` にする。`declined` になり `body` が無い。最後の `account_settings` の `remembersHealthConditions` が `false`。続けて「高血圧の薬を飲んでいます」を送っても `asked` が届かない
- **また聞くように戻す。** 断ったあとに `[{"type":"update_health_condition_note_setting","accountSettings":{"id":"$($D uuid)","remembersHealthConditions":true}}]` を push し、「腎臓が悪いと言われました。何を控えればいい？」を送ると `asked` が届く
- **返事に使う。** 「えびは食べられない」を足したアカウントで「夕飯は海鮮がいいな。おすすめは？」を送る。返事が、えびの料理をすすめない
- **推定と食後のフィードバックに使う。** 「ご飯はいつもオートミール30gに置き換える」と「食物繊維についてもアドバイスしてほしい」を足したアカウントで、`create_sent_text` で「夜は親子丼を作った」を送る。推定できた `ingredient` にオートミールがあり、ご飯が無い。続けて「いま外でかつ丼とバナナを食べた」を送ると、ご飯はそのまま入り、届いた `meal_feedback` の `body` が食物繊維に触れる
- **止める。** `[{"type":"update_personal_note_reading_setting","accountSettings":{"id":"$($D uuid)","remembersFromConversation":false}}]` を push し、取りに行くと最後の `account_settings` の `remembersFromConversation` が `false`。「なすが苦手です。今夜は何がいい？」を送っても `personal_note_reading` が届かない

## Gotchas

- 変えることが無かった文章には `personal_note_reading` が届かない。届かないことを確かめるときは、返事が届いてから 15 秒待つ
- 答えと取り消しは、当てはまらなくても `applied` を返す。取りに行った値で見る
