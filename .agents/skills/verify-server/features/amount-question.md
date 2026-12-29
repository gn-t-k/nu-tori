# 主食の量の質問

ユーザーが量の分からないご飯・麺・食パンを含む食事を記録し、推定が終わると、その食事に主食の量の質問が1つ届く。答えると量と答えが残り、同じ盛り方で同じ答えが2回続くと、覚えていることに足されて、次から聞かれない。

## Sub-features

- `amount-question-ask` 推定が終わった食事に、主食の量の質問が届く
- `amount-question-known` 添えた文に量があるか、その主食の量を覚えていれば届かない
- `amount-question-pace` その日にもう聞いていれば（聞いた食事を消しても）届かない。続けて3回答えなかったあとの食事にも届かない
- `amount-question-answer` 答えると、材料の量と答えが変わる。答え直せる
- `amount-question-remember` 同じ盛り方で同じ答えが2回続くと、覚えていることに足される。「会話から覚える」がオフのときと、「元に戻す」で消したあとは足されない
- `amount-question-delete` 食事を消すと、質問も消える

## How to get to it (user POV)

- 食事を記録する（[食事の記録と推定](./meal-estimation.md)）。端末は推定が終わったあと `GET /v1/sync/changes` で `amount_question` を取りに行く
- 食事のカードの量のボタン（ご飯なら「軽め」「ふつう」「大盛り」。麺と食パンでは名前が違う）、「数字で入れる」「変える」。端末は `update_ingredient` と `answer_amount_question` を続けて送る。材料の今の量と同じなら `answer_amount_question` だけを送る
- 「覚えました」の横の「元に戻す」。端末は `delete_personal_note` を送る
- 食事を消す（`delete_meal`）

## Driving it with verify-server

Preconditions:

- `$D sign-in "$run" amount` で作ったアカウント
- 推定が動く回（`VERIFY_SERVER_ANTHROPIC_API_KEY` に鍵を渡して立てる）

- **聞く。** `create_sent_text` で「昼にカレーライスを食べた」を送る。推定が終わったあとに取りに行くと、`amount_question` の `subject` が「ご飯」で、`choices` が3つ届く。食事の ID を `m`、材料の ID を `i` とする
- **答える。** `$D push "$run" amount "[{\"type\":\"update_ingredient\",\"ingredientId\":\"$i\",\"quantity\":300},{\"type\":\"answer_amount_question\",\"mealId\":\"$m\",\"grams\":300}]"` を送る（材料の `edibleGramsPerUnit` が 1 のとき。違えば `quantity` は 300 を割った値）。どちらも `applied` で、取りに行くと `answeredGrams` が 300
- **消す。** `$D push "$run" amount "[{\"type\":\"delete_meal\",\"mealId\":\"$m\"}]"` を送る。取りに行くと `amount_question_deletion`（`record` は空）がある
- **同じ日にもう聞かない。** 続けて「夜に牛丼を食べた」を送る。推定が終わっても、その食事の `amount_question` は届かない

## Gotchas

- 覚えることと続けて3回の決まりは日をまたぐので、手元で通さない。`server/src/amount-question/http/amount-question-sync.test.ts` が確かめている
- 質問は 200 kcal 以上の主食にだけ届く。成分表に結びつかなかった主食と、おにぎり・寿司・弁当などの盛り方を選べない料理には届かない
- 最後に受けた同期の要求の版が 1.4.0 より前なら届かない
- あとに送った食事があると、前の食事には届かない。次の食事は、質問が届いてから送る
