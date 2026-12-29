# 覚えていること

使う人の事情や好みの一覧。アカウントの画面から開き、自分で足す・書き換える・消す。会話で伝えたことは、返事の下に「覚えました」と出て一覧に入る。病名などは「覚えておきますか？」と聞き、「覚える」を押したものだけが入る。

## Sub-features

- `note-edit` 一覧で足す・書き換える・消す
- `personal-note-long` 欄に入るのは 500 字まで。保存すると合計が 5,000 字を超えるときは「保存」を押せず、理由が出る
- `personal-note-count` 50 件あると「追加」を押せず、理由が一覧の下に出る
- `note-off` 「会話から覚える」を止める。「病名や薬なども覚える」だけを止める
- `note-read` 返事の下に、覚えたこと・書き換えたこと・消したことが出る
- `note-ask` 病名などを聞き、「覚える」「覚えない」で答える
- `note-undo` 会話からの書き換えと削除を元に戻す
- `note-missing-meal` 聞かれた食事の、記録が無い日の数え方を変える

## How to get to it (user POV)

- タイムラインの右上のアカウント（`account`）を押し、「あなたについて覚えること」（`personal-notes-row`）を押す。「追加」（`personal-note-add`）か行（`personal-note`）を押す。行を左へ送ると「削除」が出る。書き換える画面の「この項目を削除」（`personal-note-delete`）でも消せる
- 同じ画面の「会話から覚える」と、オンのときだけ下に出る「病名や薬なども覚える」（`personal-note-remembers-health-conditions`）を切り替える。「覚えない」を押すと、下のスイッチがオフになる
- 週の振り返りの下の質問（[目標と週の振り返り](./goal.md)）を聞かれた人だけに、同じ画面の下に「記録が無い日の数え方」（`missing-meal-answer-lunch` など）が出る
- 事情を書いて送り、返事の下の「覚えました」（`personal-note-reading-remembered`）を押すと、一覧が開く
- 返事の下の「覚える」（`personal-note-reading-remember`）・「覚えない」（`personal-note-reading-decline`）・「元に戻す」（`personal-note-reading-undo`）を押す。「覚えない」のあとに出る「設定を開く」（`personal-note-reading-open-notes`）でも、同じ画面が開く

## Driving it with verify-ios

Preconditions:

- なし（場面が、偽の同期サーバーを作る）

- **自分で直す・止める。** `$S/ui-test.sh EditPersonalNotesUITests`
- **全部の字数の上限（`personal-note-long`）。** `$S/ui-test.sh EditPersonalNotesAtTotalLengthUITests`
- **1つの字数の上限（`personal-note-long`）。** UI テストは無い。`$S/launch.sh "$run" signed-in online` で開き、`account` →「あなたについて覚えること」（`personal-notes-row`）→「追加」（`personal-note-add`）を押す。501 字を `xcrun simctl pbcopy <UDID>` で端末に入れ、欄を長押しして「ペースト」で貼る。欄（`personal-note-body`）に 500 字だけ残り、「保存」を押すと一覧の行に出る
- **件数の上限（`personal-note-count`）。** UI テストも、50 件ある場面も無い。`../SKILL.md` の「手元のサーバーにつないで動かす」のアカウントに、サーバーの地図の[覚えていること](../../verify-server/features/personal-notes.md)の「件数の上限」で 50 件足してから開く
- **会話から覚える・聞かれて答える・元に戻す。** `$S/ui-test.sh RememberFromConversationUITests`
- **記録が無い日の数え方を変える（`note-missing-meal`）。** `$S/ui-test.sh AnswerMissingMealQuestionUITests` の `test_振り返りの下の質問に答え_あなたについて覚えることで変えると_カードの答えも変わること`
- **手で見るとき。** `$S/launch.sh "$run" signed-in personal-notes` で開き、「痛風と言われた」を送る。返事が届いて数秒で「覚えておきますか？」が出る

## Gotchas

- 偽の同期サーバーは、会話からの書き換えを返さない。UI テストが見る「元に戻す」は、消したものだけ。書き換えとその取り消しは、手元のサーバーにつないで見る
- 偽の同期サーバーは、決まった本文にだけ答えて読み取る（`UITestLaunch+SyncScenario.swift` の `personalNoteTalks`）。病名と好みの見分けは、サーバーの地図の[覚えていること](../../verify-server/features/personal-notes.md)で確かめる
