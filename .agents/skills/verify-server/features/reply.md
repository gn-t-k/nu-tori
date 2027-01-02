# 送った文章と返事

ユーザーが入力欄に書いて送った文章は、読み分けで食事か会話になる。会話なら返事が作られ、送った端末は見守る要求で本文が流れてくるのを読み、ほかの端末は取りに行く要求で返事を受け取る。写真も、添えた文と一緒に読み分けられ、会話なら写真を見て返事が作られる。返事を作れなかった文章は送り直せ、食事と読み分けられた文章は会話として送り直せる。

## Sub-features

- `reply-send` 送った文章が届き、送った文章の状態ができる
- `reply-classify` 読み分けで、食事か会話になる（食事なら [食事の記録と推定](./meal-estimation.md) の文章の食事）
- `reply-stream` 見守る要求で、返事の本文が流れ、返事ありで閉じる
- `reply-pull` 取りに行く要求で、返事が届く
- `reply-goal-feedback` カロリーが目安の前後10%の日に「今日はどうだった？」と尋ねると、目安どおりと答え、超過の話をしない
- `reply-nutrients` 食物繊維やビタミンの量を、記録の数字で答える
- `reply-meal-search` 前の食事のことを尋ねると、記録を探して答える
- `reply-intake-summary` 食べた量の平均を尋ねると、期間の記録をまとめて答える
- `reply-nutrient-summary` ビタミンやミネラルが足りているかを尋ねると、期間の記録をまとめ、国の基準と並べて答える
- `reply-food-nutrients` 食べ物の栄養や、足すとよい食べ物を尋ねると、食品成分表の値で、食べる量の数字を答える
- `reply-training-guide` 筋トレをする人の減量と増量の選び方・増量の速さ・たんぱく質の量を尋ねると、一般的な目安と、その人の記録を並べて答える
- `reply-diet-guide` 減量の休み方・目標に届いたあとの戻し方・体重が動かないときのことを尋ねると、勧めを1つに決めて答える
- `reply-weight-history` 体重の移り変わりを尋ねると、期間の記録をまとめて答える
- `reply-shop-menu` 店の名前を挙げて相談すると、店の公表値から品をすすめる
- `reply-meal-correction` 「半分残した」のように書くと、返事と一緒に食事の記録が変わり、元に戻せる
- `reply-user-edited-meal` アプリで食事を直してから「実際の量に調整した」と書くと、直した内容を確かめて答える
- `reply-repeat-meal` 「昨日の朝と同じの記録しといて」のように頼むと、返事と一緒に前と同じ食事が記録される
- `reply-remove-meal` 「食べてないよ」と書くと、写した食事はすぐ、推定した食事は確かめてから、返事と一緒に消える
- `reply-referenced-meals` 返事が指し示す食事が、返事と一緒に届く
- `reply-app-guide` アプリの使い方を尋ねると、押す場所を案内する
- `photo-conversation` 会話と読み分けた写真に、返事が届く
- `photo-earlier` 前に送った写真のことを尋ねると、その写真を見て答える
- `record-conversation-photos` 会話の写真を「食事として記録」すると、元の時刻の食事ができて推定される
- `reply-resend` 返事を作れなかった文章を送り直す
- `reply-resend-as-conversation` 食事と読み分けられた文章を、会話として送り直す

## How to get to it (user POV)

- 入力欄に書いて送る。端末は `create_sent_text` を送り、続けて `GET /v1/sent-texts/{sentTextId}/reply-stream` をつなぐ
- 入力欄で写真を選び、「どれがいいかな？」と書いて（または書かずに）送る。端末は、`showsPhotoConversations` を付けた `create_meal`（文は `sentText`）と写真の控えを送る
- 写真の付いた吹き出しの「食事として記録」。端末は `record_photo_conversation_as_meal` を送る
- ほかの端末で開く。`GET /v1/sync/changes` で `sent_text_status` と返事を取りに行く
- 返事を作れなかった文章の「送り直す」。端末は `resend_sent_text` を送る
- 食事になった文章の「会話として送り直す」。端末は `resend_sent_text_as_conversation` を送る
- 返事の下の「元に戻す」。端末は `undo_meal_corrections` を送る

## Driving it with verify-server

Preconditions:

- `$D sign-in "$run" reply` で作ったアカウント
- 返事まで見るなら、`VERIFY_SERVER_ANTHROPIC_API_KEY` に開発用のワークスペースの鍵を渡して立てた回

- **送る。** `t=$($D uuid)` として、`$D push "$run" reply "[{\"type\":\"create_sent_text\",\"sentText\":{\"id\":\"$t\",\"body\":\"今日はよく歩いたので、少し脚が疲れた\",\"sentAt\":$(date +%s)000,\"timeZone\":\"Asia/Tokyo\"}}]"` を送る。`applied`
- **見守る。** `$D call "$run" reply GET /v1/sent-texts/$t/reply-stream --timeout 120` を、送ったらすぐに送る（返事ができ終わってからつなぐと、本文が流れずに閉じる）。Server-Sent Events で `reply_started`、`text_delta` が流れ、最後が `replied` で閉じる。食事と読み分けられた文章は `classified_as_meal`、止まれば `reply_halted`、作れなければ `reply_failed` で閉じる
- **読み分け。** 数秒おきに `$D pull "$run" reply | jq -c --arg t "$t" '[.[] | select(.kind=="sent_text_status" and .record.sentTextId==$t) | .record] | last'` を読む。`classification` が `conversation` になり、`replyStatus` が進む
- **取りに行く。** 取りに行く応答に、`$t` に応える返事（種類 `ai_utterance`）が届き、本文が見守る要求で流れた分と同じ。途中で失敗した試みがあると `text_discarded` のあとに本文が初めから流れ直すので、比べるのは最後の `text_discarded` よりあとの `text_delta` だけ。`sent_text_status` の `replyStatus` が返事ありに進む
- **食事の文章。** 本文を `server/e2e/meal-text-body.ts` の文面にして送る。`classification` が `meal` になり、`sentTextId` が `$t` の `meal` ができる
- **細かい栄養を尋ねる。** 食事の文章の推定ができたあとに「今日の食物繊維はどれくらい？」を送る。返事の数字が、`docs/agents/shared-rules.md` の「栄養の合計」の数え方で `fiber_g` を足した値と合い、`mealIds` にその食事の ID がある
- **使い方を尋ねる。** 「体重はどうやって記録するの？」を送る。返事が、入力欄の「体重を記録」の丸を押すことを案内する
- **次の食事を尋ねる。** 目標を決めた別のアカウントで、送る場所が朝（4:00〜10:30）になる `timeZone` を選び、「朝にサラダチキン2つとカツサンド2つを食べた」を送る。ひとことが届いたあと、同じ `timeZone` で「お昼は何を食べるのがいい？」を送る。返事が昼食を提案し、ひとことと同じく軽めがよいと伝え、「ゆとり」「余裕」と書かない
- **今日の出来を尋ねる。** 目標を決めたアカウントで、`kind` が `daily_guide` の記録の `energyKcal` を読み、朝・昼・夕の食事を「朝8時に…を食べた」のように送り、その日の合計をその 101〜109% にする（足りない分は、材料の1つの量を `update_ingredient` で少しだけ変えて合わせる。ご飯を何杯分も増やすと、返事は直した量の話をする）。「今日の食事、どうだった？」を送る。返事が目安どおりかほぼ同じと伝え、「超えた」「超過」と書かない。材料の量を増やして 111% 以上にしてから同じことを尋ねると、超えたことを伝える
- **前の食事を尋ねる。** `eatenAt` を20日前にした食事を、`entryMethod` を `picked` にした `create_meal` と写真の控え（[食事の記録と推定](./meal-estimation.md) の「撮っておいた写真。」）で送り、推定ができたあとに「最後に<その料理>を食べたのはいつ？」と「最後にうなぎを食べたのはいつ？」を送る。1つめの返事は20日前の日付を答え、2つめは記録に見当たらないと答える。どちらも、見守る要求で流れた本文と、届いた返事の本文が同じ
- **食べた量をまとめる。** 「前の食事を尋ねる。」のアカウントで「先月は1日平均で何kcal食べてた？」を送る。その食事のある月なら、返事の数字が、朝昼夕のそろった日か、1日の合計がふだんと離れていない日だけを足して日数で割った値と合う。まとめる日が無ければ平均を言わない
- **ビタミンやミネラルが足りているかを尋ねる。** 食事の文章の推定ができたあとに「最近、鉄分は足りてる？」を送る。返事の量が、その日の材料の `iron_mg` を「栄養の合計」の数え方で足した値と合い（平均を出せる日が無ければ合計を答える）、基準の量が `server/src/domain/adult-dietary-reference-intakes.ts` の値のままで、「食事摂取基準」の名前が入る
- **食べ物の栄養を尋ねる。** 「バナナって炭水化物どんな？」と「たんぱく質があと20gくらいとりたい。何を足せばいい？」を送る。返事の数字が、`server/src/domain/food-composition/food-composition-table.json` の 100 g あたりの値に、返事に書かれた重さを掛けた値と合う
- **筋トレをする人の食べ方を尋ねる。** 体重を記録してから「増量ってどれくらいのペースがいい？筋トレ歴は2年くらい」を送る。返事に、`server/src/reply/domain/reply-guides.ts` の週の割合と、記録した体重を掛けた kg がある
- **減量の休み方を尋ねる。** 減量の目標を決めたアカウントで「減量始めて4か月。1週間くらい休んでもいい？」を送る。返事が、休んでよいことと、目標の画面の「きついとき」から休むことを伝える。[目標の設定](./goal-setup.md) の「1週間休む。」のあとに「いま休み中だよね、いつまで？」を送ると、戻る日と、休みの目安の kcal を答える。「体重が止まってる。食べる量減らすべき？」を送ると、1日の目安より減らすことを勧めない
- **体重の移り変わりを尋ねる。** `measuredAt` を30日前・15日前・今日にずらした `create_weight_record` を3件送り、「この1か月で体重はどう変わった？」と「いちばん軽かったのはいつ？」を送る。1つめは減ったか増えたかが記録と同じ向きで、2つめは送った中のいちばん軽い日の日付と値を答える
- **店で何を食べるかを尋ねる。** 手元の外食サーバーと見本の店を、[食事の記録と推定](./meal-estimation.md) の「お店の公表値。」のとおりに用意し、目標を決めたアカウントで「いま見本屋、何がいい？」を送る。返事が見本の店の品を挙げ、カロリーが入れた値と合い、`wrangler.log` の `route` `eating_out_menu` の `result` が `found`。外食サーバーを止めて同じ文章を送ると、`result` が `threw` か `timed_out` になり、返事は届いて、店の値は分からないと伝える
- **書いて直す。** 食事の文章の推定ができたあとに、`"showsMealCorrections":true` を `create_sent_text` の書き込みに足して（`sentText` の外）「半分残した」を送る。`classification` が `conversation` になり、`$t` に応える `ai_utterance` の `mealCorrections` に、その食事の料理の `dish_quantity` が並ぶ。同じ取りに行く応答で、`dish` の `quantity` が `toQuantity` に、材料の量が同じ割合に変わっている。`showsMealCorrections` を付けずに送った文章への返事は、`mealCorrections` が空で、記録も変わらない
- **違う単位で直す。** 材料の単位が `g` でない食事（「納豆ご飯を食べた」のご飯が `膳` や `杯` になった回）に、「書いて直す。」と同じ形で「ご飯は200g」を送る（記録がもう 200 g なら、違う量にする）。`ingredient_quantity` の `toQuantity` に、その材料の `edibleGramsPerUnit` を掛けると約 200 になる
- **前と同じ食事を記録してもらう。** 食事の文章の推定ができたあとに「さっきと同じの、もう1回食べたから記録しといて」を送る。`classification` が `conversation` になり、返事が記録したと言い切る。同じ取りに行く応答に、`entryMethod` が `usual_dish` で `eatenAt` が送った時刻の `meal` が1つだけ増え、料理の名前・量・材料が元の食事と同じ。続けて「うなぎの蒲焼き、前と同じの記録しといて」を送ると、`meal` は増えず、食べたものを書いて送るよう案内する
- **食べていない食事を消す。** 「前と同じ食事を記録してもらう。」で `meal` が増えたすぐあとに、`"showsMealCorrections":true` を足して「いや、食べてないよ」を送る。返事が消したと言い切り、同じ取りに行く応答で、増えた `meal` の変更が `meal_deletion` になる。続けて、推定した食事のことを「<料理の名前>も食べてない」（食事に料理がいくつもあれば「さっきの食事、まるごと食べてない」）と送ると、`meal` は残り、返事が消していいかを尋ねる。「はい」を送ると `meal_deletion` が届く。どの返事も `mealCorrections` は空
- **元に戻す。** 「書いて直す。」の返事は、`mealCorrectionsUndo` が `available`。`$D push "$run" reply "[{\"type\":\"undo_meal_corrections\",\"aiUtteranceId\":\"<ai_utterance の id>\"}]"` を送ると、直した `dish` が消え、同じ `mealId` に、直す前と同じ名前・量・材料の `dish` が新しい ID で届き、`mealCorrectionsUndo` が `undone` になる。もう一度送っても `applied` で、料理は増えない。「<料理の名前>は食べてない」（`dish_deletion`）でも同じ
- **アプリで直してから伝える。** 食事の文章の推定ができたあとに、材料の1つに `update_ingredient` で別の量を送り、続けて「実際食べたくらいの量に調整した」を送る。返事が、直した料理か材料と今の量を挙げるか、直したことを受け止め、どの食事の何を直すかを尋ねない
- **直したあとに変える。** 「書いて直す。」のあと、`mealCorrections` に並ぶ料理のどれにも、材料の1つに `$D push "$run" reply "[{\"type\":\"update_ingredient\",\"ingredientId\":\"<材料の id>\",\"quantity\":<別の量>}]"` を送る。返事の変更がもう一度届き、どの料理も変え終わると `mealCorrectionsUndo` が `unavailable` になる（変えていない料理があるあいだは `available` で、元に戻すとその料理だけが戻る）。`unavailable` になったあとに `undo_meal_corrections` を送ると、`applied` で、料理は変わらず、返事が `unavailable` のまま届き直す
- **写真を見せて相談する。** `m=$($D uuid); p=$($D uuid); t=$($D uuid)` として、`$D push "$run" reply "[{\"type\":\"create_meal\",\"showsPhotoConversations\":true,\"meal\":{\"id\":\"$m\",\"eatenAt\":$(date +%s)000,\"eatenAtUtcOffsetSeconds\":32400,\"entryMethod\":\"picked\",\"photos\":[{\"id\":\"$p\"}],\"sentAt\":$(date +%s)000,\"sentTimeZone\":\"Asia/Tokyo\"},\"sentText\":{\"id\":\"$t\",\"body\":\"どれがいいかな？\"}}]"` と、[食事の記録と推定](./meal-estimation.md) の「撮っておいた写真。」のとおりに `server/evals/photos/calorie-menu.jpg` の控えを送る。`$m` の変更が `meal_deletion` になり、`$t` の `sent_text` の `photos` に `$p` が付き、`classification` が `conversation` になって、写真の品を挙げた返事が届く。返事は「記録しました」と言わない
- **写真だけで相談する。** 「写真を見せて相談する。」と同じ書き込みを、`sentText` を付けずに新しい ID で送る。本文が空の `sent_text` が1つできて、`photos` に写真が付き、返事が届く
- **食べた料理の写真を送る。** 同じ書き込みを、`server/e2e/photos/oyakodon.jpg` の控えで、`sentText` の本文を「ご飯は半分残した」にして送る。食事のまま推定され、`classification` が `meal`。「写真を見せて相談する。」の書き込みから `showsPhotoConversations` を外して送ったときも、食事のまま推定される
- **前の写真のことを尋ねる。** 「写真を見せて相談する。」の返事のあとに「サラダだと何があったっけ？」を送る。返事が、写真にある「蒸し鶏のサラダ」と「コブサラダ」を挙げる
- **会話の写真を食事として記録する。** `$D push "$run" reply "[{\"type\":\"record_photo_conversation_as_meal\",\"sentTextId\":\"$t\"}]"` を送る。`applied` で、`eatenAt` と `photos` が `$m` と同じ、新しい ID の `meal` が1つでき、推定が始まる。`$t` の `photos` と返事は残る。もう一度送っても `meal` は増えない。その `meal` を `delete_meal` で消しても、`GET /v1/meal-photos/$p` は 200 を返す
- **会話として送り直す。** `classification` が `meal` になってから（読み分けの前に送ると `rejected`（`not_classified_as_meal`）になる）、食事になった文章に `$D push "$run" reply "[{\"type\":\"resend_sent_text_as_conversation\",\"sentTextId\":\"$t\"}]"` を送る。`applied` で、その文章の食事が消え、返事が作られる
- **送り直す。** `replyStatus` が `failed` か `halted` の文章に `$D push "$run" reply "[{\"type\":\"resend_sent_text\",\"sentTextId\":\"$t\"}]"` を送る。`applied` で、`replyStatus` が `awaiting` に戻り、返事が作られる。止まった理由が残っているあいだは、また同じ理由で `halted` になる（`daily_limit` なら、送り直しもその日の回数に数えるので、同じ日のうちは止まる）
- **止まった文章を送り直す。** `$D sign-in "$run" rexp --as-of "$(date -u -d '-60 days' +%FT%TZ)"` のアカウント（無料体験の終わったアカウント）で、セッションの名前を `rexp` にして「送る」と「見守る」を回す。見守る要求が `reply_halted`（`subscription_expired`）で閉じる。`$D pull "$run" rexp | jq -c --arg t "$t" '[.[] | select(.kind=="sent_text_status" and .record.sentTextId==$t) | {sequence, replyStatus: .record.replyStatus}] | last'` で `sequence` を控えてから、`$D push "$run" rexp "[{\"type\":\"resend_sent_text\",\"sentTextId\":\"$t\"}]"` を送る。`applied` で、同じ読み方の `sequence` が控えより進み、`replyStatus` はまた `halted`（いったん `awaiting` に戻り、また止まった）。鍵が無い回でも同じ

## Gotchas

- 写真の読み分けの呼び出しが失敗すると、写真は食事になる（文章は会話になる）。鍵の無い回では、写真の相談を確かめられない
- 読み分けの呼び出しが失敗すると、文章は会話になる。鍵の無い回でも `classification` が `conversation` になるので、それを読み分けが動いた証拠にしない。鍵の無い回で確かめられるのは、送った文章が届き、送った文章の状態ができるまで
- 無料体験の終わったアカウントと、読み分けが 24 時間の上限に達したあとの文章は、食事の文面でも `meal` にならない
- 鍵の無い回の見守る要求は、返事ができないので閉じない。`--timeout` を付けて送る。切れると 1 で終わり、それまでに届いた分を出して `requests.log` に残す
- 送り直す書き込みは、もう返事がある文章のように、何も変わらないときにも `applied` を返す。食事と読み分けられた文章への `resend_sent_text` は `rejected`（`reply_not_failed`）になる。`applied` でなく、`replyStatus` と返事が届くかを見る
- 「送り直す」で返事が作られるところは、手元では確かめられない。鍵の無い回は返事の呼び出しの再試行が続いて `failed` に着くまで待てず、鍵のある回は返事が作れてしまい `failed` に着かない。「止まった文章を送り直す」は、無料体験が終わったままなのでまた止まる
- 「会話として送り直す」は、鍵の無い回では読み分けが食事にならないので確かめられない
