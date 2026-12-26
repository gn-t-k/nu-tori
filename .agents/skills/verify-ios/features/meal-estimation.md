# 食事の記録と推定

ユーザーが入力欄の「食事を追加」の丸のメニューの「写真を選ぶ」で写真を選ぶと、食事のカードがすぐタイムラインに出て、推定が届くと料理の名前と栄養が出る。カードを押すと食事の画面に潜り、時刻を直す、料理を足す、料理と食事を消すができる。料理の画面に潜ると、料理の量と名前を直せる。

## Sub-features

- `composer-circles-while-writing` 入力欄の「食事を追加」と「体重を記録」の丸は、書いているあいだも残る
- `meal-photo-record` 選んだ写真の食事のカードが出て、推定が届くと料理の名前になり、今日の丸が食事の記録ありになる
- `meal-estimation-reopen` 写真を選んですぐ閉じても、閉じているあいだに推定を取りに行き、開き直した時点でまだ推定中なら開いたまま取りに行って、推定が届く
- `meal-photo-loading` 写真を読んでいるあいだ仮のカードを出し、食事のカードが出たら外す
- `meal-open` 食事のカードから食事の画面へ、料理の行から料理の画面へ潜って戻る
- `meal-edit` 食事の画面で時刻を直し、料理を足す・消す。料理の画面で料理の量と名前を直す。名前を直すと推定し直しが届き、直した量は残る
- `meal-nutrition-label-badge` 料理の画面の材料の行で、栄養の出どころが栄養成分表示の材料にだけ「表示」の印が出る（食事の画面とカードには出ない）
- `meal-feedback` 推定が届いたあと、食事のカードのすぐ下に食後のフィードバックが出る。最初の1つの下でだけ、これからも出すかを聞き、答えるとアカウント画面への入口に変わる。アカウント画面のスイッチでも変えられる
- `meal-delete` 食事を削除すると、カードが消え、今日の丸の食事の記録ありが外れる

## How to get to it (user POV)

- 入力欄の「食事を追加」（`composer-add-meal`）を押し、メニューの「写真を選ぶ」（`composer-photos`）を押して写真を選ぶ
- タイムラインの食事のカード（`meal-card`）を押して食事の画面に潜り、料理の行（`meal-dish`）を押して料理の画面に潜る
- 食事の画面で時刻を直す、「料理を足す」を押す、料理の行を左へ送って消す
- 料理の画面で量（`dish-quantity`）と名前（`dish-name`）を直す
- 食事の画面のいちばん下の「食事を削除」（`meal-delete`）を押し、確かめの「食事を削除」を押す
- 食後のフィードバック（`meal-feedback`）の下の問い（`meal-feedback-question`）で「出さない」か「出す」を押し、「アカウントを開く」（`meal-feedback-open-account`）を押す
- 文章の食事は [送った文章と返事](./reply.md) から入る

## Driving it with verify-ios

Preconditions:

- なし（場面が、サインイン済みのアカウントと、選んだことにする写真を作る）

- **書いているあいだも残る（`composer-circles-while-writing`）。** `$S/ui-test.sh KeepCirclesWhileWritingUITests`
- **写真の食事が推定される・消す。** `$S/ui-test.sh RecordMealFromPickedPhotosUITests`
- **読んでいるあいだ。** `$S/ui-test.sh ShowPickedPhotosLoadingUITests`
- **直す・足す・消す。** `$S/ui-test.sh EditMealUITests`
- **「表示」の印。** `$S/ui-test.sh DishNutritionLabelBadgeUITests`
- **食後のフィードバックを出すかを答え、アカウント画面で変える。** `$S/ui-test.sh AnswerMealFeedbackSettingUITests`
- **カードから潜る。** `$S/ui-test.sh OpenWrittenMealFromCardUITests`
- **手で見るとき。** `$S/launch.sh "$run" signed-in meal-estimation UI_TEST_PICKED_PHOTOS=1` で開き、`composer-add-meal` を押してメニューの「写真を選ぶ」を押す（選ぶ画面を開かずに無地の写真を1枚選んだことになる）
- **閉じても開き直しても推定が届く。** UI テストは無い。上の「手で見るとき」に `UI_TEST_MEAL_ESTIMATION_PULLS=<回数>` を足して開く。推定中を返してから、その回数だけ取りに行くと推定が届く（取得は3秒おきなので、回数×3秒）
  - 選んですぐ閉じる: 回数を 6（約18秒）にし、「写真を選ぶ」を押したらすぐホームに戻る（`button` の `home`）。30 秒待って開き直し、すぐ `shot.sh` で画面を撮る。`meal-card` に親子丼が出ている
  - 開き直した時点で推定中: 回数を 25（約75秒）にし、「写真を選ぶ」を押して開いたまま 65 秒待つ（送ったあとに取りに行くのは 60 秒まで）。`shot.sh` で推定中のカードを撮り、ホームに戻ってすぐ開き直す。触らずに 20 秒待つと、`meal-card` に親子丼が出る

## Gotchas

- 差し替えているのは写真を選ぶ標準の画面だけ（`UI_TEST_PICKED_PHOTOS`）。カメラは差し替えておらず、シミュレーターには無いので、「食事を追加」のメニューの「写真を撮る」（`composer-capture`）から撮った食事の流れは場面でも通せない。写真の読み込みやカメラに触れた PR は、`docs/agents/ios-release.md` のとおり実機で確かめる
- 手で動かすときは、`wait_for_ui` で `meal-card` を 30 秒ほど待つ
