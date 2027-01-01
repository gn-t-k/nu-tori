# 食事の記録と推定

ユーザーが入力欄の「食事を追加」の丸のメニューの「写真を選ぶ」で写真を選ぶと入力欄に載り、送ると食事のカードがすぐタイムラインに出て、推定が届くと料理の名前と栄養が出る。カードを押すと食事の画面に潜り、時刻を直す、料理を足す、料理と食事を消すができる。料理の画面に潜ると、料理の量と名前、材料の量を直し、栄養を数字で入れ、材料を足す・消すことができる。

## Sub-features

- `composer-circles-while-writing` 書く欄が横幅いっぱいに広がり、「食事を追加」と「体重を記録」の丸は、書いているあいだもその下に残る
- `meal-camera-caption` 「写真を撮る」で入力欄の下にカメラが出る。撮って「写真を使用」を押すと入力欄に写真が載り、文を添えて送ると、自分のメッセージの下に写真の食事が付く
- `composer-photo-restore` 送る前の写真と文は、アプリを終了して開き直しても入力欄に残り、そのまま送れる
- `composer-photo-unconfirmed` 撮って「写真を使用」を押さずにアプリを閉じても、開き直すと写真が入力欄に載っている
- `meal-photo-record` 選んだ写真が入力欄に載り、送ると食事のカードが出て、推定が届くと料理の名前になり、入力欄の上の今日の残り（`today-intake`）に食べた量が入る
- `meal-photo-split-caption` 選んだ写真に文を添えて送ると、撮影時刻の離れた写真は別の食事に分かれ、どれも同じ1つのメッセージに付く
- `meal-estimation-reopen` 写真を送ってすぐ閉じても、閉じているあいだに推定を取りに行き、開き直した時点でまだ推定中なら開いたまま取りに行って、推定が届く
- `meal-estimation-retry` 推定できなかった食事の画面で「推定をやり直す」を押すと、すぐに「推定し直しています…」に変わり（カードも同じ）、推定が届くと料理が出る。サーバーが自動でやり直しているあいだも同じ表示で、ボタンは押せない。短い時間にやり直しすぎた食事では、ボタンが押せなくなって下に「少し時間をおいてもう一度お試しください。」が出て、やり直せる時刻になると押せるように戻る
- `meal-photo-loading` 写真を読んでいるあいだ、入力欄に枚数分の枠が出て送れない。読み終えると写真に替わり、送れる
- `composer-photo-limit` 写真が10枚載ると、「写真を撮る」と「写真を選ぶ」が押せなくなり、入力欄の下にわけが出る
- `meal-open` 食事のカードから食事の画面へ、料理の行から料理の画面へ潜って戻る
- `meal-edit` 食事の画面で時刻を直し、料理を足す・消す。料理の画面で料理の量と名前を直す。名前を直すと推定し直しが届き、直した量は残る
- `meal-published-badge` 料理の画面の材料の行で、栄養成分表示とお店の公表値の材料にだけ「公表値」の印が出て、下にどちらの値かが出る。お店の値は、店の名前と確かめた日のリンクから元の表が開く（食事の画面とカードには印が出ない）
- `meal-ingredient-quantity` 料理の画面で材料の量を直すと、食事のカロリーが変わる
- `meal-nutrient-citation` 食事の画面の「栄養の出典」から、食品成分表の説明の画面に潜る。食品成分表の値を使った材料があるときに出る
- `meal-dish-enter-nutrition` 料理の画面の「栄養を数字で入れる」で数字を直すと、材料が料理の名前の1つにまとまり、「入力」の印が出る
- `meal-ingredient-add` 「材料を足す」で名前と量だけ入れると、足した名前の行で推定を待つ。「栄養を自分で入れる」をオンにすると、推定を待たずに「入力」の印つきで足す
- `meal-ingredient-delete` 材料の行を左へ送って消す。材料が1つだけのときは消す操作が出ない
- `amount-question` 推定が届いた食事のカードの中で、ご飯・麺・食パンの量を聞く。答えるとカードのカロリーと今日の残りが変わり、質問は答えの1行に縮む。同じ答えが続くと「覚えました」と「元に戻す」が出る
- `meal-feedback` 推定が届いたあと、食事のカードのすぐ下に食後のフィードバックが出る。最初の1つの下でだけ、どんなことを知りたいかを聞き、答えるとアカウント画面への入口に変わる。「何も出さない」を選ぶと出なくなり、アカウント画面のスイッチでも変えられる
- `meal-feedback-interest` 最初のひとことの下で選んだか書いたことが、「あなたについて覚えること」の一覧に出る
- `meal-delete` 食事を削除すると、カードが消え、今日の残りから食べた量が外れる

## How to get to it (user POV)

- 入力欄の「食事を追加」（`composer-add-meal`）を押し、メニューの「写真を選ぶ」（`composer-photos`）を押して写真を選ぶ
- 「写真を撮る」（`composer-capture`）でカメラ（`camera-panel`）を出し、シャッター（`camera-shutter`）、「写真を使用」（`camera-use`）か「撮り直す」（`camera-retake`）の順に押す。つまみ（`camera-grabber`）で広げる・縮める、×（`camera-close`）で閉じる
- 入力欄の写真（`composer-photo`）は、右上の×（`composer-photo-remove`）で外し、文を書いて送る（`composer-send`）
- タイムラインの食事のカード（`meal-card`）を押して食事の画面に潜り、料理の行（`meal-dish`）を押して料理の画面に潜る
- 食事の画面で時刻を直す、「料理を足す」を押す、料理の行を左へ送って消す
- 推定できなかった食事の画面で「推定をやり直す」（`meal-retry-estimation`）を押す
- 料理の画面で量（`dish-quantity`）と名前（`dish-name`）を直す
- 料理の画面の材料の行の量（`dish-ingredient-quantity`）を直す
- 料理の画面のいちばん下の「この料理を削除」（`dish-delete`）を押す。最後の1品なら、確かめのあと食事ごと消える
- 食事の画面の「栄養の出典」（`nutrient-citation`）を押す
- 料理の画面で「栄養を数字で入れる」（`dish-enter-nutrition`）か「材料を足す」（`dish-add-ingredient`）を押し、シートで入れて「保存」を押す。材料の行を左へ送って「削除」を押す
- 食事の画面のいちばん下の「食事を削除」（`meal-delete`）を押し、確かめの「食事を削除」を押す
- 食事のカードの質問（`amount-question`）で、量のボタン（`amount-question-choice`）か「数字で入れる」（`amount-question-type`）を押す。答えたあとは「変える」（`amount-question-change`）、覚えたあとは「元に戻す」（`amount-question-undo`）を押す
- 食後のフィードバック（`meal-feedback`）の下の問い（`meal-feedback-question`）で「どれくらい食べていいか」「たんぱく質・脂質・炭水化物のバランス」「体調や腸活、ビタミンなど細かい栄養」「何も出さない」（`meal-feedback-answer-energy`・`-balance`・`-micronutrients`・`-nothing`）のどれかを押すか、「自分で書く」（`meal-feedback-answer-write`）を押してシートに書き「保存」を押す。答えたあとは「アカウントを開く」（`meal-feedback-open-account`）を押す
- 文章の食事は [送った文章と返事](./reply.md) から入る

## Driving it with verify-ios

Preconditions:

- なし（場面が、サインイン済みのアカウントと、選んだことにする写真を作る）

- **書いているあいだも残る（`composer-circles-while-writing`）。** `$S/ui-test.sh KeepCirclesWhileWritingUITests`
- **撮って、文を添えて送る。** `$S/ui-test.sh SendCapturedMealWithCaptionUITests`
- **送る前の写真と文が残る。** `$S/ui-test.sh RestoreComposerPhotoAfterRelaunchUITests`
- **確かめる前に閉じた写真が残る。** `$S/ui-test.sh KeepUnconfirmedPhotoAfterRelaunchUITests`
- **写真の食事が推定される・消す。** `$S/ui-test.sh RecordMealFromPickedPhotosUITests`
- **選んだ写真に文を添えて送り、食事が分かれる。** `$S/ui-test.sh SendPickedPhotosWithCaptionUITests`
- **読んでいるあいだ。** `$S/ui-test.sh ShowPickedPhotosLoadingUITests`
- **10枚で足せなくなる（`composer-photo-limit`）。** UI テストは無い。`$S/launch.sh "$run" signed-in meal-estimation UI_TEST_PICKED_PHOTOS=10` で開き、写真を選ぶ。`composer-photo-limit` が出て、メニューの `composer-capture` と `composer-photos` が押せない
- **直す・足す・消す。** `$S/ui-test.sh EditMealUITests`
- **材料の量を直す（`meal-ingredient-quantity`）。** UI テストは無い。`$S/launch.sh "$run" signed-in meal-ingredient-edit UI_TEST_PICKED_PHOTOS=1` で開き、下の「手で見るとき」と同じく写真を送る。推定が届いたら `meal-card` → `meal-dish` を押し、ご飯の行の `dish-ingredient-quantity` を増やして「完了」を押す。戻ると、食事の画面とカードのカロリーが増えている
- **栄養の出典（`meal-nutrient-citation`）。** `$S/ui-test.sh RecordMealFromPickedPhotosUITests` は、ボタンがあることだけを見る。開いた先は、下の「手で見るとき」の場面で推定が届いてから、`meal-card` → `nutrient-citation` を押して見る
- **推定をやり直す（`meal-estimation-retry`）。** `$S/ui-test.sh RetryFailedMealEstimationUITests`。やり直しすぎたときは `$S/ui-test.sh RetryMealEstimationTooOftenUITests`。手で見るときは、下の「手で見るとき」の場面を `meal-estimation-retry`（1回目の推定に失敗し、やり直すと推定できる）か `meal-estimation-retry-limited`（はじめからやり直しすぎた形。10分たつと押せる）に替える
- **「公表値」の印（`meal-published-badge`）。** `$S/ui-test.sh DishNutritionLabelBadgeUITests`
- **栄養を数字で入れる・材料を足す・消す。** `$S/ui-test.sh CorrectDishNutritionUITests`。手で見るときは、下の「手で見るとき」の場面を `meal-ingredient-edit` に替える（足した材料の推定は終わらない）
- **知りたいことを選ぶ・書く（`meal-feedback-interest`）。食後のフィードバックを止め、アカウント画面で戻す。** `$S/ui-test.sh AnswerMealFeedbackSettingUITests`。次の食事のひとことがそのテーマになるかは、サーバーの地図の[食後のフィードバック](../../verify-server/features/meal-feedback.md)で確かめる
- **主食の量に答える・変える・元に戻す（`amount-question`）。** `$S/ui-test.sh AnswerAmountQuestionUITests`
- **カードから潜る。** `$S/ui-test.sh OpenWrittenMealFromCardUITests`
- **手で見るとき。** `$S/launch.sh "$run" signed-in meal-estimation UI_TEST_PICKED_PHOTOS=1` で開き、`composer-add-meal` を押してメニューの「写真を選ぶ」を押し（選ぶ画面を開かずに無地の写真を1枚選んだことになる）、写真が入力欄に載ったら `composer-send` を押す。撮影時刻を付けるときは、枚数の代わりに `UI_TEST_PICKED_PHOTOS_TAKEN_AT="2026:10:04 12:10:00,2026:10:04 19:30:00"` を渡す
- **カメラを手で見るとき。** `$S/launch.sh "$run" signed-in meal-estimation UI_TEST_COMPOSER_DRAFTS=<名前>` で開き、「写真を撮る」を押す。同じ名前で開き直すと、送っていない写真と文が残っている（名前を渡さないと、起動のたびに空から始まる）
- **閉じても開き直しても推定が届く。** UI テストは無い。上の「手で見るとき」に `UI_TEST_MEAL_ESTIMATION_PULLS=<回数>` を足して開く。推定中を返してから、その回数だけ取りに行くと推定が届く（取得は3秒おきなので、回数×3秒）。開き直すときは、ホームに戻って2秒ほど置いてから `xcrun simctl launch <UDID> app.nu-tori` を呼ぶ（すぐ呼ぶとホームのまま残ることがある。`launch.sh` は場面の始めに戻る）
  - 送ってすぐ閉じる: 回数を 6（約18秒）にし、写真を選んで `composer-send` を押したらすぐホームに戻る（`button` の `home`）。30 秒待って開き直し、すぐ `shot.sh` で画面を撮る。`meal-card` に親子丼が出ている
  - 開き直した時点で推定中: 回数を 25（約75秒）にし、写真を選んで `composer-send` を押し、開いたまま 65 秒待つ（送ったあとに取りに行くのは 60 秒まで）。`shot.sh` で推定中のカードを撮り（もう推定が届いていたら、`launch.sh` からやり直す）、ホームに戻って開き直す。触らずに 20 秒待つと、`meal-card` に親子丼が出る

## Gotchas

- 写真を選ぶ標準の画面とカメラは差し替えている。映像、ズーム、ピント、フラッシュ、写真の向き、音量ボタンのシャッターは場面では確かめられないので、写真の読み込みやカメラに触れた PR は、`docs/agents/ios-release.md` のとおり実機で確かめる
- 手で動かすときは、`wait_for_ui` で `meal-card` を 30 秒ほど待つ
