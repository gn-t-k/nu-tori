# 送った文章と返事

ユーザーが入力欄に書いて送ると、吹き出しの下に「読んでいます」が出て、返事が届くとそれに置き換わる。食事と読み分けられた文章には食事のカードがつながり、会話として送り直せる。返事を作れなかった文章には1行が出て、送り直せる。写真に質問を添えて送っても、同じように返事が届く。吹き出しと返事は長押しでコピー・選択できる。

## Sub-features

- `reply-send` 書いて送ると吹き出しが出て、読んでいますのあとに返事が届く
- `reply-meal-text` 食事の文章を送ると、吹き出しの下に食事のカードがつながり、推定が届くと料理の名前になる
- `reply-resend-as-conversation` 食事になった文章を会話として送り直すと、カードが消えて返事が届く
- `reply-resend` 返事を作れなかった文章を送り直すと、1行が消えて返事が届く
- `reply-photo` お店のメニューなどの写真に質問を添えて送ると、推定中のカードが写真と文の吹き出しに替わって返事が届く。「食事として記録」を押すと、写真が食事のカードに移り、推定が届く
- `reply-correct-meal` 記録した食事を「半分残した」と送ると、返事が届いたときには料理と材料の量が変わっていて、返事の下に変えたこと（「カレーライス 1皿 → 0.5皿」）と「元に戻す」が出る。押すとすぐ「元に戻しました。」に替わり、量は次の同期で前の量に戻る
- `reply-copy-select` 吹き出しと返事を長押しして、コピー・テキストを選択できる
- `reply-open-meal` 返事の下に出る、返事が指し示す食事の行から、食事の画面へ潜る

## How to get to it (user POV)

- 入力欄の書く欄（`composer-field`）に書いて、送る（`composer-send`）を押す
- 食事のカードのつながった吹き出しの「会話として送り直す」（`resend-as-conversation`）を押す
- 写真を載せて文を書き、送る。返事が届いた写真の下の「食事として記録」（`record-as-meal`）を押す
- 「返事を作れませんでした」の1行（`reply-failed-line`）の「送り直す」（`reply-resend`）を押す
- 返事の下の、変えたこと（`meal-correction-line`）に続く「元に戻す」（`meal-corrections-undo`）を押す
- 返事の下の食事の行（`reply-meal`）を押す
- 吹き出しか返事を長押しし、メニューの「コピー」か「テキストを選択」を押す

## Driving it with verify-ios

Preconditions:

- なし（場面が、送った文章の本文で答え方を決める偽の同期サーバーを作る）

- **送ると返事が届く・送り直す。** `$S/ui-test.sh SendTextWithConversationScenarioUITests`
- **写真に質問を添えて送る・食事として記録する（`reply-photo`）。** `$S/ui-test.sh AskAboutPhotoUITests`。手で見るときは、下の「手で見るとき」の場面を `photo-conversation` に替え、「写真を撮る」で撮って「どれがいいかな？」と添えて送る
- **ひらがなを確定して送る。** `$S/ui-test.sh SendConfirmedKanaTextUITests`
- **書いて食事を直し、元に戻す。返事の下の行から食事の画面へ潜る。** `$S/ui-test.sh UndoMealCorrectionsUITests`。手で見るときは、下の「手で見るとき」の場面を `meal-correction` に替え、「カレー半分残しちゃった」と送る
- **コピーと選択。** `$S/ui-test.sh CopyAndSelectUtteranceUITests`。返事の「コピー」は、ボタンが出ることだけを見る（押して貼るのは吹き出しだけ）。全体が選ばれたかはテストが確かめないので、回のフォルダの `evidence/attachments/` の画面（「全体を選んだ返事」「全体を選んだ吹き出し」）で見る
- **手で見るとき。** `$S/launch.sh "$run" signed-in conversation` で開き、書く欄（`composer-field`）に、画面のかなのキーボードのキーを押して変換しながら「ここまでの食事のフィードバックをください。」と入れ、`composer-send` を押す。1字でも違うと返事は届かない。送ってから10秒ほどで返事（`reply`）が届く

## Gotchas

- 見守る要求で返事の本文が流れる様子は、偽の同期サーバーでは流れない（取りに行く要求で届く）
- 偽の同期サーバーは、決まった本文にだけ答える（`UITestLaunch+SyncScenario.swift` の `answer(sentText:)`）。ほかの本文には返事も読み分けも返さない
- `type_text` は日本語を打てない。画面のかなのキーボードのキーを押して入れる
